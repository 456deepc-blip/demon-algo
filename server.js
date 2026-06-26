const WebSocket=require('ws');const express=require('express');const fetch=require('node-fetch');const app=express();const cors=require('cors');app.use(cors());
let balance=100000,pos=0,entryPrice=0,slPrice=0,tslHigh=0,qty=0,pnl=0,realizedPnL=0;let historyPrices=[],vwapNum=0,vwapDen=0,logs=[],trades=[];
function addLog(msg){const t=new Date().toTimeString().substring(0,8);logs.push(`[${t}] > ${msg}`);(logs.length>30)&&logs.shift();}
function addHistory(type,ent,ex,tpnl){const t=new Date().toTimeString().substring(0,8);trades.push({time:t,type,entry:ent,exit:ex,pnl:tpnl});}
fetch("https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=5m&limit=50").then(res=>res.json()).then(data=>{
data.forEach(c=>{const cl=parseFloat(c[4]),v=parseFloat(c[5]),h=parseFloat(c[2]),l=parseFloat(c[3]);historyPrices.push(cl);(historyPrices.length>20)&&historyPrices.shift();const tp=(cl+h+l)/3;vwapNum+=tp*v;vwapDen+=v;});
addLog("Server Initialized. Scanning Market...");initWebSocket();});
function initWebSocket(){const ws=new WebSocket("wss://stream.binance.com:9443/ws/btcusdt@kline_5m");
ws.onmessage=function(e){const json=JSON.parse(e.data),k=json.k,closePrice=parseFloat(k.c),volume=parseFloat(k.v),high=parseFloat(k.h),low=parseFloat(k.l);
let sum=0;for(let i=0;i<historyPrices.length;i++)sum+=historyPrices[i];const currentSma=historyPrices.length>0?sum/historyPrices.length:closePrice;
const tp=(closePrice+high+low)/3;const currentVwap=vwapDen>0?(vwapNum+(tp*volume))/(vwapDen+volume):closePrice;
(pos==0)&&(closePrice>currentSma&&closePrice>currentVwap?(pos=1,entryPrice=closePrice,qty=balance/entryPrice,slPrice=entryPrice*(1-0.004),tslHigh=entryPrice,addLog("BUY LONG at $"+entryPrice)):(closePrice<currentSma&&closePrice<currentVwap?(pos=-1,entryPrice=closePrice,qty=balance/entryPrice,slPrice=entryPrice*(1+0.004),tslHigh=entryPrice,addLog("SELL SHORT at $"+entryPrice)):null));
(pos==1)&&(pnl=qty*(closePrice-entryPrice),(closePrice>tslHigh?(tslHigh=closePrice,slPrice=tslHigh*(1-0.004)):null),(closePrice<=slPrice?(balance+=qty*(slPrice-entryPrice),realizedPnL+=qty*(slPrice-entryPrice),addHistory("LONG",entryPrice,slPrice,qty*(slPrice-entryPrice)),addLog("EXIT LONG"),pos=0,pnl=0):null));
(pos==-1)&&(pnl=qty*(entryPrice-closePrice),(closePrice<tslHigh?(tslHigh=closePrice,slPrice=tslHigh*(1+0.004)):null),(closePrice>=slPrice?(balance+=qty*(entryPrice-slPrice),realizedPnL+=qty*(entryPrice-slPrice),addHistory("SHORT",entryPrice,slPrice,qty*(entryPrice-slPrice)),addLog("EXIT SHORT"),pos=0,pnl=0):null));
(k.x)&&(historyPrices.push(closePrice),(historyPrices.length>20)&&historyPrices.shift(),vwapNum+=tp*volume,vwapDen+=volume);};
ws.onclose=function(){setTimeout(initWebSocket,3000);};}
app.get('/status',(req,res)=>res.json({balance,realizedPnL,pos,entryPrice,slPrice,pnl,logs,trades}));
app.listen(process.env.PORT||3000,()=>console.log('Demon Server Running'));
  
