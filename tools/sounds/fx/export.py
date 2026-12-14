import numpy as np, wave, os, re
from scipy.signal import resample_poly
import sounds
from sounds import *
import pathlib
OUT=str(pathlib.Path(__file__).resolve().parents[3]/'assets/sounds/fx'); os.makedirs(OUT,exist_ok=True)
by={n:x for g,n,x in sounds.S}
def find(pfx): return next(x for n,x in by.items() if n.startswith(pfx))
def lv(x,target=0.13,doFade=True):
    x=fade(x.copy()) if doFade else x.copy(); r=np.sqrt(np.mean(x**2)); x*=target/max(r,1e-6); p=np.max(np.abs(x))
    return x*(0.6/p) if p>0.6 else x
def save(name,x):
    y=resample_poly(x,320,441); y=np.clip(y,-1,1)
    with wave.open(f'{OUT}/{name}.wav','wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(32000); w.writeframes((y*32767).astype('<i2').tobytes())
OUTN=[]
def put(name,x): save(name,x); OUTN.append(name)
# ---- seamless loops (steady level; the game sets the volume by distance) ----
def xloop(x,cf=0.15):
    n=int(cf*SR); a=x[:-n].copy(); a[:n]=a[:n]*np.linspace(0,1,n)+x[-n:]*np.linspace(1,0,n); return a
d=3.2+0.15; t=T(d)
f=140+18*np.sin(2*np.pi*(1/3.2)*t*2); blade=0.6+0.4*np.sin(2*np.pi*38*t)
hum=(osc(f,t,'saw')*0.5+osc(f*2,t,'sin')*0.3)*blade; hum=lp(hum,1800)+bp(N(d),1500,4000)*0.15*blade
put('loopDrone',lv(xloop(hum),0.075,False))
t=T(3.35); fanx=bp(N(3.35),300,2600)*(0.7+0.3*np.sin(2*np.pi*9*t))+lp(osc(48+3*np.sin(2*np.pi*t/3.2),t,'saw'),300)*0.25
put('loopFan',lv(xloop(fanx),0.075,False))
P=np.pi/1.7  # an arm sweeps past every P s; the loop holds 2 sweeps, peak at its start
d=2*P; t=T(d); sw=(0.5+0.5*np.cos(2*np.pi*t/P))**6
barsx=bp(N(d+0.15),500,2200)[:len(t)]*(0.12+0.88*sw)*0.8+osc(150+25*sw,t,'tri')*0.08
n=int(0.1*SR); barsx[-n:]*=np.linspace(1,0.0,n)**0.5; barsx[:n]*=np.linspace(0,1,n)**0.5
put('loopBars',lv(barsx,0.075,False))
# ---- living one-shots ----
put('laserBuzz',lv(laser(),0.075))
put('droneClank',lv(find('Drone: clank')))
put('laserZap',lv(find('Laser: zap')))
put('meteorFall',lv(meteor()))
put('gateSlide',lv(slide(),0.075))
# ---- Sky Tower ----
put('skyCrack',lv(find('Breaking platform'))); put('skyPop',lv(find('One-bounce'))); put('skyBoing',lv(boing()))
put('skyRing',lv(find('Boost ring'))); put('themeChime',lv(find('New theme'))); put('milestone',lv(find('Milestone')))
# ---- Jet Hop ----
put('jetPuff',lv(puff())); put('jetPass',lv(passw())); put('jetBoost',lv(find('Boost pickup'))); put('jetCheck',lv(find('Checkpoint'))); put('jetClose',lv(find('Close call')))
# ---- Crystal Rush: one pop per cascade step ----
for i,m in enumerate([72,74,76,79,81,84]): put(f'crPop{i}',lv(pop(m)))
put('crLine',lv(find('Line blast'))); put('crBomb',lv(find('Bomb crystal')))
# ---- Meteor Slash ----
put('msIce',lv(find('Ice rock'))); put('msIron',lv(find('Iron rock'))); put('msGold',lv(find('Gold rock'))); put('msFire',lv(find('Fire rock'))); put('msCombo',lv(find('Several rocks')))
# ---- board games ----
put('lineDone',lv(find('Line / row'))); put('fogClear',lv(find('Fog clears'))); put('iceMelt',lv(find('Ice melts'))); put('fuelReveal',lv(find('Hidden fuel'))); put('woodKnock',lv(find('Wall / bridge')))
# ---- all games ----
put('levelDone',lv(find('Level complete'))); put('newBest',lv(find('New best')))
for i,s in enumerate([0,2,4,5,7,9]): put(f'streak{i}',lv(chime(72+s,0.5,7)*0.6))
put('streakReset',lv(tone(55,0.3,10,'tri')))
put('tick',lv(tone(84,0.12,30,'sq'))); put('tickLast',lv(tone(91,0.12,30,'sq')))
# ---- rival effects ----
for n,x in by.items():
    m=re.match(r'(\w+) ·',n)
    if m: put('fx'+m.group(1),x)  # already levelled by sounds.level
print(len(OUTN)); None
