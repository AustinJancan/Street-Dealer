from pathlib import Path
import math
out=Path(__file__).resolve().parents[1]/'app/public/assets/courses'
out.mkdir(parents=True,exist_ok=True)
for idx,name in enumerate(['coast','harbor','canyon']):
 sky=[('#6978bd','#ffb77c'),('#070f28','#47376b'),('#424675','#ed9670')][idx]
 accent=['#c5fa4b','#61e9ff','#ffb779'][idx]
 a=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 520"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="{sky[0]}"/><stop offset="1" stop-color="{sky[1]}"/></linearGradient><linearGradient id="road" x2="0" y2="1"><stop stop-color="#334453"/><stop offset="1" stop-color="#15282c"/></linearGradient><linearGradient id="water" x2="0" y2="1"><stop stop-color="#4d9bb0"/><stop offset="1" stop-color="#163e56"/></linearGradient></defs><path fill="url(#sky)" d="M0 0h960v520H0z"/>']
 a.append(f'<circle cx="740" cy="125" r="{34 if idx==1 else 60}" fill="{ "#dcecff" if idx==1 else "#ffe7b5"}" opacity=".88"/>')
 for k in range(4):
  y=80+k*35;a.append(f'<path d="M{-100+k*230} {y}h180l55 12h-280z" fill="#f4cbbd" opacity=".12"/>')
 if idx!=2:
  a.append('<path fill="url(#water)" d="M0 270h960v250H0z"/>')
  for k in range(20):
   y=300+k*10;x=570+(k*37%280);a.append(f'<path d="M{x} {y}h{20+k*7}" stroke="#c9e9df" opacity=".15" stroke-width="2"/>')
  for k in range(29):
   x=k*36-15;h=35+(k*37%100);w=23+(k%3)*7;y=275-h
   col=['#5b5d82','#726b93','#697e96'][k%3] if idx==0 else ['#132544','#21304d','#2b2b4b'][k%3]
   a.append(f'<path d="M{x} 275V{y}h{w}v{h}z" fill="{col}"/>')
   for j in range(int(h/15)):
    a.append(f'<path d="M{x+4} {y+8+j*15}h{w-8}" stroke="{accent if idx==1 else "#f7cea5"}" stroke-width="3" opacity=".4"/>')
 else:
  a.append('<path d="M0 280l120-85h90l35 85 90-140h140l60 140 150-110h110l65 140v210H0z" fill="#98655b"/><path d="M0 340l95-100h95l50 100 95-55h130l65 70 175-100h135l120 85v180H0z" fill="#b87855"/>')
  for k in range(8):a.append(f'<path d="M0 {290+k*23}h960" stroke="#f0b17f" stroke-width="5" opacity=".17"/>')
 a.append('<path d="M0 520V420Q150 280 410 290Q670 300 600 380Q560 425 770 520Z" fill="#b4b5a4"/>')
 a.append('<path d="M0 520V442Q158 298 414 305Q638 308 559 385Q512 435 700 520Z" fill="url(#road)"/>')
 a.append(f'<path d="M0 444Q158 298 414 305Q638 308 559 385Q512 435 700 520" fill="none" stroke="{accent}" stroke-width="8"/>')
 a.append('<path d="M110 520Q228 372 420 350Q514 340 486 390Q450 435 566 520" fill="none" stroke="#eee6b9" stroke-width="5" stroke-dasharray="21 20"/>')
 if idx==0:
  for x,y,s in [(92,370,1.4),(224,318,.8),(800,398,1.8),(690,315,.8)]:
   a.append(f'<g transform="translate({x} {y}) scale({s})"><path d="M0 0Q12-55 8-106" fill="none" stroke="#725a4c" stroke-width="9"/><path d="M8-106Q-35-139-55-102Q-22-112 8-106Q4-153 38-146Q17-123 8-106Q62-138 78-100Q44-116 8-106Q51-92 45-61Q32-88 8-106Q-30-83-39-65Q-41-98 8-106" fill="#306c55"/></g>')
  a.append('<g stroke="#ffdfb4" fill="none" opacity=".75"><circle cx="858" cy="237" r="65" stroke-width="3"/><path d="M793 237h130m-65-65v130m-46-111 92 92m0-92-92 92m46-46-35 116m35-116 35 116" stroke-width="2"/></g>')
 elif idx==1:
  for x,y,s in [(100,355,1.3),(795,359,1.5),(647,289,.6)]:
   a.append(f'<g transform="translate({x} {y}) scale({s})"><path d="M-20 0v-140h25v140m-38-140h140v12H-33" fill="#26304a" stroke="#4b6c91" stroke-width="2"/><path d="M80-128v72" stroke="#57e5ff"/><circle cy="-147" r="4" fill="#ff637e"/></g>')
  for k in range(8):
   x=30+k*100;y=400+(k%2)*45;a.append(f'<path d="M{x} {y}v-30h65v30z" fill="{["#5d3672","#246c83","#a45355"][k%3]}" stroke="#71aec1" stroke-width="1"/>')
  for k in range(7):a.append(f'<path d="M{560+k*18} {395+k*17}l{30+k*8} 1" stroke="{accent}" stroke-width="4" opacity=".4"/>')
 else:
  for x,y,s in [(80,400,1.5),(800,410,2),(650,305,.7)]:
   a.append(f'<g transform="translate({x} {y}) scale({s})" fill="none" stroke="#476a48" stroke-width="9" stroke-linecap="round"><path d="M0 0v-65m0 33h-18v-20m18 3h18v-23"/></g>')
  a.append('<path d="M275 306v-47q0-43 44-43h40q40 0 40 43v36h-21v-29q0-27-28-27h-23q-30 0-30 27v37z" fill="#ad6b49"/>')
 for k in range(3):
  x=270+k*100;y=355+k*8;a.append(f'<g transform="translate({x} {y}) rotate(-12)"><rect x="-12" y="-12" width="25" height="25" rx="5" fill="{accent}" opacity=".85"/><path d="M-4-1 0-5 4-1 0 6z" fill="#fff" opacity=".8"/></g>')
 a.append('</svg>');(out/(name+'.svg')).write_text(''.join(a))
print('Created three original course illustrations')