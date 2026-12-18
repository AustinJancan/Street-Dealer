// Disposable scalar design verification, not production logic.
const simulate=(boost,mode)=>{let s=0,v=0,t=0;while(s<3600&&t<300){let target=mode==='contrast'?31:mode==='alternate'?44:48; if(mode==='reference'&&t%10<2)target+=boost;v+=(target-v)*0.02;s+=v/60;t+=1/60;}return +t.toFixed(2)};
for(const boost of [10,14,18]){const reference=simulate(boost,'reference'),contrast=simulate(boost,'contrast'),alternate=simulate(boost,'alternate');console.log(JSON.stringify({boost,reference,contrast,alternate,contrastFraction:contrast/reference-1,pass:contrast/reference>1.1&&alternate<100}));}
