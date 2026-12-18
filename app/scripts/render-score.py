"""Street Dealer race score. Offline render only. Run from app with Python 3,
NumPy, FluidSynth/TimGM6mb and FFmpeg. No runtime or build dependencies.
A / B / A' structure, 24 bars. Notes are scale degrees, dots are rests and
dashes sustain the preceding note. The last two bars pre-roll into bar one.
"""
from pathlib import Path
import ctypes as C
import math, random, subprocess, sys
import numpy as np

# Name, tempo, tonic, mode, GM lead/comp/bass/ostinato/answer, chord degrees,
# two phrases (8 eighths per bar), bass rhythm, kick and snare (sixteenths).
scores = [
 ('Frostbite Pass',152,62,'maj',(10,4,38,8,81),'15644125',
  '3-5.8653 2-5-3.21 6.8-9865 4-321-2-','3.456-83 2-3-521. 4.6-5.43 2-7,2-5.',0,'0a','4c'),
 ('Coral Cay',134,60,'maj',(114,27,33,12,73),'14516425',
  '.35-6.53 4-6.8-64 .572.3-2 1-3.5-3.','6.856.35 .46.8654 2.4-6.45 7-5.2-3.',1,'068b','4c'),
 ('Neon Heights',126,65,'dor',(62,5,36,28,65),'11451421',
  '1.3-5.61 .8-75.31 4.6-8.64 5--.3.21','3.5.6-8. 9-86.543 4-2.4.56 5.31.-1.',2,'048c','4c'),
 ('Harvest Loop',158,62,'maj',(21,25,32,105,71),'14155141',
  '135-3532 4-6-8654 313-5653 2-7,2-5.','5.725-32 3-5-8-53 464-5432 1---3.2.',3,'08','4c'),
 ('Redrock Run',142,64,'phr',(26,24,34,45,56),'12174121',
  '1--.5-43 2.4-6542 315-4321 7,2-4.21','4-6-8-64 5-31.321 2.4-6-42 1---1.21',4,'036a','4c'),
 ('Midnight Grid',154,61,'min',(81,89,39,80,87),'61576174',
  '6-8-5.3. 1.3.5-8- 9-5-7-52 7.65.32.','3-6.8-96 8.53.135 7.9-8752 4-6-5-3.',5,'048ac','4c'),
 ('Paradise Cove',136,65,'mix',(11,4,33,26,66),'17411475',
  '5.3-1.35 7.2-4.72 6-8.6465 3---.135','8.5-6.53 4-8.9-86 7-24.7-4 5--.23-4',1,'039b','4c'),
 ('Sunset Blvd',116,63,'dor',(80,4,37,27,63),'14147345',
  '3--.5.61 8--.6.54 .15-3.21 4-6.8--.','7.2-4.72 3.5-7.53 6--.8.64 .53-2-1.',6,'037a','4c'),
 ('Canopy Run',168,62,'min',(12,45,38,13,75),'14657345',
  '1.351.35 46.864.5 6.386.38 7-52.321','2-74.2.4 3.57.835 4-68.645 7.5.2-5.',0,'06a','4c'),
 ('Caldera',160,60,'min',(30,61,34,48,81),'11651764',
  '1.1.3-51 8--.7531 6.6.8-63 5.7-5-32','8-5-1.35 7-42.742 3.6.8-96 8-64.321',7,'038ab','4c'),
 ('Moonshot',139,64,'lyd',(88,89,38,98,10),'12512145',
  '3--.5.89 9--.6.42 7-9.8752 3---.5-3','2.46.9-6 8-5.3-21 4-6-8.64 5---7.9.',5,'04ac','4c'),
 ('Rainline',172,65,'min',(5,91,39,11,82),'64173521',
  '.68-6.53 4---.6-4 3.51.835 7---.42.','3.5.7-53 2--.5.72 4-62.453 1---3-5.',0,'0a','4c'),
 ('Neon Tokyo',162,62,'min',(107,90,38,80,81),'61751645',
  '6.868653 1-355.38 7.974742 5--.7532','1.381.35 6-8-9-86 4.68.645 7-5-2.35',5,'048c','4c'),
 ('Sump Line',144,63,'dor',(87,16,39,115,61),'14171147',
  '1.1.5--3 .46.8-64 3.1.5.31 7-2.4.2.','1.3.5.8. 5-3.1.35 6-.48-64 2.4.7-2.',4,'036b','8'),
 ('SoCal Shore',150,67,'maj',(27,4,36,25,56),'15645451',
  '8-5.3.13 2.5-7.52 6-8.6-53 4--.6543','5.7.9-75 6-86.4-3 2.5.7.92 8---5.3.',2,'048ac','4c'),
 ('Belmont Breakers',148,64,'mix',(27,26,33,114,65),'17415147',
  '1.358-65 7-5.4275 6-468.64 5-3.2153','5.727-54 8-531.35 4.6-8986 7-425.71',1,'0368a','4c'),
 ('Lab 404',151,60,'dor',(81,5,38,98,80),'16431674',
  '1.531.38 6.535-21 3.248-75 6.42.3-5','8-561.38 9.87.653 5.6-5421 3-521-..',5,'048a','4c'),
 ('Yeti Mountain',158,62,'min',(10,48,33,11,60),'16451765',
  '8-5.3456 7.658-53 4-236.42 5.37.521','3.5-8765 6-42.753 7-568-53 2.431-..',6,'0368','4c'),
 ('Los Angeles',128,63,'mix',(65,4,36,27,62),'14761475',
  '3.5-6.83 7-5.6-43 4.13.5-6 7.65.321','5-68.753 4.62.3-5 6.87.53- 2.3-1-..',2,'048b','4c'),
 ('Clover County',148,67,'maj',(105,25,32,21,40),'14516451',
  '135.86-5 4685.321 2.3546-2 531.2-35','8.756.53 4-631.24 5.678-32 315.1-..',3,'08','4c'),
]
modes = dict(maj=[0,2,4,5,7,9,11], min=[0,2,3,5,7,8,10],
             dor=[0,2,3,5,7,9,10], phr=[0,1,3,5,7,8,10],
             mix=[0,2,4,5,7,9,10], lyd=[0,2,4,6,7,9,11])
# Bass onsets and scale-step offsets, chord stabs and arp hits.
grooves = [
 ('036aef',[0,0,4,0,7,4],'269c','02578adf'),
 ('0368be',[0,4,7,0,4,7],'26ae','369b'),
 ('03679be',[0,7,4,6,7,0,4],'036be','26ae'),
 ('048c',[0,4,0,4],'26ae','02468ace'),
 ('036ab',[0,0,7,4,0],'069','0368be'),
 ('02468ace',[0,7,0,7,4,7,0,7],'08','0123456789abcdef'),
 ('037abe',[0,7,0,4,6,7],'079e','26be'),
 ('02368abe',[0,0,0,4,0,0,7,4],'068e','02468ace')]
SR=44100
lib=C.CDLL('libfluidsynth.so.3')
I,P,S,D=C.c_int,C.c_void_p,C.c_char_p,C.c_double
def fn(name,res,*params):
 f=getattr(lib,name)
 f.argtypes=params
 f.restype=res
 return f
settings=fn('new_fluid_settings',P)()
fn('fluid_settings_setnum',I,P,S,D)(settings,b'synth.sample-rate',SR)
fn('fluid_settings_setnum',I,P,S,D)(settings,b'synth.gain',0.42)
fn('fluid_settings_setint',I,P,S,I)(settings,b'synth.chorus.active',0)
fn('fluid_settings_setint',I,P,S,I)(settings,b'synth.cpu-cores',1)
new=fn('new_fluid_synth',P,P)
load=fn('fluid_synth_sfload',I,P,S,I)
program=fn('fluid_synth_program_select',I,P,I,I,I,I)
on=fn('fluid_synth_noteon',I,P,I,I,I)
off=fn('fluid_synth_noteoff',I,P,I,I)
cc=fn('fluid_synth_cc',I,P,I,I,I)
render=fn('fluid_synth_write_float',I,P,I,P,I,I,P,I,I)
free=fn('delete_fluid_synth',None,P)
def steps(s):return [int(x,16) for x in s]
def rms(x):return np.sqrt(np.mean(x*x))
def level(x,db):
 assert rms(x)>1e-6
 return x*(10**(db/20)/rms(x))
def produce(track):
 name,bpm,tonic,mode,patch,roots,a,b,g,kicks,snares=scores[track]
 r=random.Random(2030+track)
 scale=modes[mode]
 unit=60*SR/bpm/4
 total=round(24*16*unit)
 groove,offsets,stabs,arps=grooves[g]
 def pitch(deg):return tonic+12*((deg-1)//7)+scale[(deg-1)%7]
 events=[]
 kickTimes=[]
 def play(ch,start,key,duration,velocity):
  swing=0.18 if g in (2,3,6) and int(start)%2 else 0
  start=round((start+swing)*unit)
  velocity=min(125,velocity+r.randint(-4,4))
  assert 10<key<105
  events.append((start,ch,key,velocity))
  events.append((start+round(duration*unit),ch,key,0))
 for bar in range(24):
  t=bar*16
  j=bar%8
  lift=bar>=16
  root=int(roots[j^4] if 8<=bar<16 else roots[j])
  low=root if pitch(root)-tonic<=6 else root-7
  transition=j==7
  sparse=bar in (8,9)
  # Rhythm section
  for h in steps(kicks if not sparse else '08'):
   play(9,t+h,36,1,113 if h%4==0 else 94)
   kickTimes.append(round((t+h)*unit))
  for h in steps(snares):
   play(9,t+h,38,1,105)
   if lift or g in (1,2,5,6):play(9,t+h+.08,39,.9,75)
  for h in range(0,16,1 if g in (0,4,6) and not sparse else 2):
   play(9,t+h,46 if h in (6,14) and not sparse else 42,.68,44 if h%2 else 81 if h%4 else 60)
  if j in (0,4):play(9,t,49,3,80 if j==0 else 55)
  if transition:
   for h,note in zip([10,12,13,14,15],[38,50,48,45,41]):
    play(9,t+h,note,.7,102)
  if g in (1,3) or track==8:
   for h,key in zip([2,3,6,9,12,14],[64,63,62,64,63,62]):
    play(9,t+h,key,.8,75)
  # Bass, inverted chords and moving inner voice
  bass=steps(groove)
  for i,h in enumerate(bass):
   if sparse and h not in (0,8):continue
   key=pitch(low+offsets[i])-24
   if key<32:key+=12
   play(2,t+h,key,min(3.6,(bass[i+1] if i+1<len(bass) else 16)-h-.2),103 if i==0 else 91)
  for h in steps('08' if sparse else stabs):
   for i,interval in enumerate([0,2,4,6] if g in (2,6) else [0,2,4]):
    key=pitch(root+interval)
    while key>=tonic+5:key-=12
    play(1,t+h+i*.035,key,6.9 if sparse or g==5 else 1.15,80-i*3)
  for i,h in enumerate(steps(arps)):
   if sparse and i%2:continue
   key=pitch(low+[0,4,7,2,4,7,9,4][(i+j%2)%8])
   play(3,t+h,key,1.28 if g!=5 else .8,76 if not sparse else 94)
  # The opening motif answers itself, then passes to a second instrument.
  phrase=(b if (j>=4) != (8<=bar<16) else a).split()[bar%4]
  assert len(phrase)==8, (name,phrase)
  for i,char in enumerate(phrase):
   if char in '.-':continue
   d=int(char) if char!=',' else 0
   if 8<=bar<16:
    # Keep the chord tone of each accent as the harmony moves under it.
    if i==0:d=min([root+n for n in (-7,-5,-3,0,2,4,7,9)],key=lambda n:abs(n-d))
   hold=1
   while i+hold<8 and phrase[i+hold]=='-':hold+=1
   ch=4 if 8<=bar<16 else 0
   pos=t+i*2+(0.28 if g==3 and i%2 else 0)
   play(ch,pos,pitch(d),hold*2-.32,100 if i%2==0 else 87)
   if lift and (hold>1 or i in (0,4)):
    play(4,pos,pitch(d-2),hold*2-.48,73)
  if j in (1,3,5,7):
   for i,h in enumerate([11,13,15]):
    play(5,t+h,pitch(low+[4,7,9][i]),.77,83)
 # Mix stems separately to keep the different instrument banks balanced.
 pre=round(32*unit)
 def stem(channels,db):
  synth=new(settings)
  bank=load(synth,b'/usr/share/sounds/sf2/TimGM6mb.sf2',1)
  assert bank>=0
  for ch in channels:
   patchid=0 if ch==9 else (patch+(62,))[ch]
   assert program(synth,ch,bank,128 if ch==9 else 0,patchid)==0
   cc(synth,ch,10,[62,40,64,86,69,52,64,64,64,64][ch])
   cc(synth,ch,91,12 if ch in (9,2) else 32)
   cc(synth,ch,7,83 if ch==5 else 108)
  out=np.zeros((total+pre,2),np.float32)
  p=0
  order=[]
  for start,ch,key,v in events:
   if ch not in channels:continue
   order.append((start+pre,ch,key,v))
   if start>=total-pre:order.append((start+pre-total,ch,key,v))
  for n,ch,key,v in sorted(order)+[(pre+total,-1,0,0)]:
   n=min(total+pre,n)
   if n>p:
    addr=out.ctypes.data+8*p
    render(synth,n-p,addr,0,2,addr,1,2)
    p=n
   if ch>=0:
    if v:on(synth,ch,key,v)
    else:off(synth,ch,key)
  free(synth)
  return level(out[pre:],db)
 drums=stem([9],-20.0)
 bassline=stem([2],-21.0)
 keys=stem([1],-26)
 upper=stem([3,5],-27)
 hook=stem([0,4],-20.7)
 # Tempo-linked stereo echo, short pump and rounded kick layer.
 echo=round(3*unit)
 hook+=.16*np.roll(hook[:,::-1],echo,axis=0)+.062*np.roll(hook,2*echo,axis=0)
 env=np.ones((total,1),np.float32)
 seconds=np.arange(round(1.75*unit))/SR
 body=np.sin(2*np.pi*(53*seconds+1.8*(1-np.exp(-seconds*65))))*np.exp(-seconds*22)
 for q in kickTimes:
  ix=(np.arange(body.size)+q)%total
  drums[ix,:]+=.21*body[:,None]
  env[ix,0]=1-.31*np.exp(-seconds*18)
 mix=drums+(bassline+keys+upper)*env+hook
 mix=level(mix,-17)
 mix=np.tanh(mix*2.25)
 mix=level(mix,-18.8)
 mix*=min(1,.61/np.max(np.abs(mix)))
 # AAC priming is signalled in the container. Keep cuts at quiet crossings.
 mix[:70]*=np.linspace(0,1,70)[:,None]
 mix[-70:]*=np.linspace(1,0,70)[:,None]
 path=Path('public/audio')/('circuit-%02d.m4a'%(track+1))
 subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-c:a','aac','-b:a','144k','-movflags','+faststart','-metadata','title='+name,str(path)],input=mix.astype('<f4').tobytes(),check=True)
 print(f'{name} {bpm} bpm {total/SR:.2f}s {20*math.log10(rms(mix)):.2f} dBFS {path.stat().st_size//1000} KB',flush=True)
if __name__=='__main__':
 for i in ([int(x)-1 for x in sys.argv[1:]] if sys.argv[1:] else range(len(scores))):produce(i)
