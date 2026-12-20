from lib import *
S=[]  # (group, name, mono array)
LOOPS=('Drone: propeller','Laser: electric','Fan','Jet Hop spinning','Jet Hop moving')
def level(x,n):
    x=fade(x.copy()); r=np.sqrt(np.mean(x**2)); target=0.075 if n.startswith(LOOPS) else 0.13
    x*=target/max(r,1e-6); p=np.max(np.abs(x))
    return x*(0.6/p) if p>0.6 else x
def add(g,n,x): S.append((g,n,level(x,n)))
# ---------- LIVING SOUNDS ----------
def drone_hum(d=3.2):
    t=T(d); prox=np.sin(np.pi*t/d)**2  # approach & pass
    f=140+18*np.sin(2*np.pi*0.7*t); blade=0.6+0.4*np.sin(2*np.pi*38*t)
    x=(osc(f,t,'saw')*0.5+osc(f*2,t,'sin')*0.3)*blade
    x=lp(x,900)*(1-prox)+lp(x,2500)*prox+bp(N(d),1500,4000)*0.15*blade
    return x*(0.15+0.85*prox)
add('Living sounds','Drone: propeller hum (gets louder as you get close)',drone_hum())
add('Living sounds','Drone: clank when you bump it',mix((0,bp(N(0.4),2000,7000)*env(T(0.4),0.001,25)),(0,sum(np.sin(2*np.pi*f*T(0.6)) for f in (523,1310,2093))*env(T(0.6),0.001,9)*0.5)))
def laser(d=0.9):
    # only the beam's buzz, for the 0.9 s it is on
    t=T(d)
    buzz=(osc(110,t,'saw')*0.5+osc(220.7,t,'sq')*0.25)*(0.8+0.2*np.sin(2*np.pi*14*t))
    return lp(buzz,2200)*np.minimum(1,t*30)*np.minimum(1,(d-t)/0.08)
add('Living sounds','Laser: electric buzz while it is on (0.9 s)',laser())
add('Living sounds','Laser: zap when it hits you',mix((0,osc(1800*np.exp(-T(0.35)*9)+200,T(0.35),'sq')*env(T(0.35),0.001,10)*0.5),(0,bp(N(0.3),2500,9000)*env(T(0.3),0.001,18)*0.6)))
def fan(d=3.2):
    t=T(d); x=bp(N(d),300,2600)*(0.7+0.3*np.sin(2*np.pi*9*t)); x=x+lp(osc(48+3*np.sin(t),t,'saw'),300)*0.25
    return x*np.sin(np.pi*t/d)**1.5
add('Living sounds','Fan / wind: whoosh while you are in the wind',fan())
def meteor():
    d=1.4; t=T(d); f=2200*np.exp(-t*1.4)+300
    wh=osc(f,t,'sin')*0.35*np.minimum(1,t/0.2)+bp(N(d),800,3000)*0.25*(t/d)
    th=mix((0,lp(N(0.5),180)*env(T(0.5),0.002,9)*3),(0,np.sin(2*np.pi*55*T(0.5))*env(T(0.5),0.002,8)))
    return mix((0,wh),(d-0.02,th))
add('Living sounds','Meteor: falling whistle, then thud',meteor())
def bars(d=3.8):
    # matches the bar's turn (1.7 rad/s): each arm sweeps past about every 1.85 s, a soft swoosh each time
    t=T(d); w=1.7/np.pi; sw=(0.5+0.5*np.cos(2*np.pi*w*t))**6
    return bp(N(d),500,2200)*(0.12+0.88*sw)*0.8+osc(150+25*sw,t,'tri')*0.08
add('Living sounds','Jet Hop spinning bars: whirr',bars())
def slide(): t=T(0.7); return (bp(N(0.7),1500,5000)*0.4+osc(320+120*np.sin(np.pi*t/0.7),t,'tri')*0.25)*np.sin(np.pi*t/0.7)
add('Living sounds','Jet Hop moving gate: metal slide',slide())
# ---------- SKY TOWER ----------
add('Sky Tower','Breaking platform: crack',mix((0,hp(N(0.25),1200)*env(T(0.25),0.001,30)),(0.05,lp(N(0.3),900)*env(T(0.3),0.001,14)*0.8),(0.02,tone(52,0.3,14,'tri')*0.6)))
add('Sky Tower','One-bounce platform: pop',mix((0,osc(500*np.exp(-T(0.15)*10)+180,T(0.15),'sin')*env(T(0.15),0.001,25)),(0,hp(N(0.05),3000)*env(T(0.05),0.001,80)*0.3)))
def boing(): t=T(0.7); f=180+260*np.exp(-t*4)*(1+0.25*np.sin(2*np.pi*14*t)); return osc(f,t,'sin')*env(t,0.002,4.5)
add('Sky Tower','Spring: boing',boing())
def riser(d=0.9): t=T(d); return (osc(300+900*(t/d)**1.5,t,'tri')*0.6+bp(N(d),2000,8000)*0.25*(t/d))*(t/d)**0.7
add('Sky Tower','Boost ring: short collect',mix((0,arp([84,91],0.04,lambda m:chime(m,0.22,16)*0.6)),(0,hp(N(0.12),3000)*env(T(0.12),0.002,30)*0.25)))
add('Sky Tower / Jet Hop','New theme: soft chime run',arp([72,76,79,84,88],0.09,lambda m:chime(m,1.4,3)*0.5))
add('Sky Tower','Milestone floor (every 50)',mix((0,arp([67,72,76],0.08,lambda m:tone(m,0.4,8,'sq')*0.25)),(0.24,chime(84,1.2,3)*0.6)))
# ---------- JET HOP ----------
def puff(): t=T(0.22); return lp(N(0.22),1400)*env(t,0.004,18)*1.2+osc(140*np.exp(-t*6)+60,t,'sin')*env(t,0.002,20)*0.4
add('Jet Hop','Jetpack puff on each tap',puff())
def passw(): t=T(0.35); return bp(N(0.35),600,4000)*np.sin(np.pi*t/0.35)**2
add('Jet Hop','Passing a gate: whoosh',passw())
add('Jet Hop','Boost pickup: short collect',mix((0,arp([79,86],0.035,lambda m:chime(m,0.2,18)*0.6)),(0.02,bp(N(0.15),1500,6000)*np.sin(np.pi*T(0.15)/0.15)*0.3)))
add('Jet Hop','Checkpoint chime',arp([76,83],0.12,lambda m:chime(m,1.2,3.5)))
add('Jet Hop','Close call: swish past a pipe',mix((0,hp(N(0.3),2500)*np.sin(np.pi*T(0.3)/0.3)**3*0.8),(0.05,osc(900+700*T(0.25)/0.25,T(0.25),'sin')*env(T(0.25),0.01,12)*0.3)))
# ---------- CRYSTAL RUSH ----------
def pop(m): t=T(0.22); return mix((0,osc(nf(m)*(1+0.5*np.exp(-t*60)),t,'sin')*env(t,0.001,16)),(0,hp(N(0.03),3000)*env(T(0.03),0.001,90)*0.2))
add('Crystal Rush','Cascade: match pops rising in pitch',arp([72,74,76,79,81,84],0.22,pop))
add('Crystal Rush','Line blast crystal',mix((0,osc(200+2400*T(0.45)/0.45,T(0.45),'saw')*env(T(0.45),0.01,4)*0.3),(0,bp(N(0.5),1500,7000)*env(T(0.5),0.01,6)*0.4),(0.4,chime(88,0.8,5)*0.4)))
add('Crystal Rush','Bomb crystal',mix((0,np.sin(2*np.pi*np.cumsum(50+120*np.exp(-T(0.7)*12))/SR)*env(T(0.7),0.001,5)),(0,lp(N(0.8),1200)*env(T(0.8),0.001,6)*0.8),(0.05,arp([84,88,91],0.04,lambda m:chime(m,0.6,6)*0.3))))
# ---------- METEOR SLASH ----------
add('Meteor Slash','Ice rock: shatter',mix(*[(i*0.02,chime(90+((i*5)%9),0.5,10)*0.4) for i in range(8)],(0,hp(N(0.4),3000)*env(T(0.4),0.001,10)*0.5)))
add('Meteor Slash','Iron rock: clang',sum(np.sin(2*np.pi*f*T(1.0))*a for f,a in ((310,1),(845,0.6),(1532,0.4),(2410,0.25)))*env(T(1.0),0.001,4.5))
add('Meteor Slash','Gold rock: coins',mix(*[(i*0.06,chime(96-(i%3)*2,0.5,9)*0.5) for i in range(6)]))
add('Meteor Slash','Fire rock: burst',mix((0,lp(N(0.7),2500)*env(T(0.7),0.005,5)),(0,np.sin(2*np.pi*np.cumsum(90+200*np.exp(-T(0.5)*10))/SR)*env(T(0.5),0.001,7)*0.6)))
add('Meteor Slash','Several rocks in one swipe: combo',mix((0,hp(N(0.25),2000)*np.sin(np.pi*T(0.25)/0.25)*0.5),(0.15,arp([72,79,84,91],0.06,lambda m:tone(m,0.35,9,'sq')*0.25))))
# ---------- BOARD GAMES ----------
add('Board games','Line / row / tank / link done',arp([79,86],0.07,lambda m:chime(m,0.8,5)*0.6))
add('Board games','Fog clears (Moon Camp)',mix((0,bp(N(0.8),800,5000)*np.sin(np.pi*T(0.8)/0.8)*0.4),(0.2,chime(84,0.8,4)*0.3)))
add('Board games','Ice melts (Fuel Up frozen tank)',mix((0,hp(N(0.6),2500)*env(T(0.6),0.002,6)*0.3),*[(0.1+i*0.12,pop(84+i*3)*0.5) for i in range(4)]))
add('Board games','Hidden fuel revealed',mix((0,arp([76,81],0.06,lambda m:chime(m,0.7,6)*0.5)),(0,hp(N(0.1),3000)*env(T(0.1),0.001,40)*0.2)))
add('Board games','Wall / bridge / boulder touch: wood knock',mix((0,np.sin(2*np.pi*190*T(0.2))*env(T(0.2),0.001,30)),(0,bp(N(0.1),600,2000)*env(T(0.1),0.001,50)*0.5)))
# ---------- ALL GAMES ----------
def jingle(ms,step,last=1.4):
    return mix(*[(i*step,(tone(m,0.6,6,'sq',(1,))*0.18+chime(m,0.6,6)*0.5)) for i,m in enumerate(ms[:-1])],(step*(len(ms)-1),chime(ms[-1],last,2.5)+tone(ms[-1]-12,last,2.5,'tri')*0.3))
add('All games','Level complete (before the win sheet)',jingle([72,76,79,84],0.11))
add('All games','New best run (Free play)',mix((0,jingle([67,72,76,79,84,88],0.09,1.8)),(0.5,bp(N(1.4),2000,8000)*np.sin(np.pi*T(1.4)/1.4)*0.15)))
add('All games','Streak: good moves climb in pitch, reset after a mistake',mix(*[(i*0.32,chime(72+[0,2,4,5,7,9][i],0.5,7)*0.6) for i in range(6)],(2.0,tone(55,0.3,10,'tri')*0.5),(2.5,chime(72,0.5,7)*0.6)))
add('All games','Last 5 seconds: ticks',mix(*[(i*1.0,(tone(84 if i<4 else 91,0.12,30,'sq')*0.25)) for i in range(5)]))
# ---------- RIVAL EFFECTS ----------
E=[
('Bibo · Radar Jam',mix(*[(i*0.35,osc(1200,T(0.3),'sin')*env(T(0.3),0.002,10)*0.5) for i in range(3)],(0,bp(N(1.2),500,1500)*0.12))),
('Linky · static / double gates',hp(N(1.2),1500)*(0.5+0.5*np.sign(np.sin(2*np.pi*7*T(1.2))))*np.exp(-T(1.2)*1.5)),
('Bloop · bubble vents',mix(*[(i*0.09,osc(300+400*T(0.12)/0.12+i*30,T(0.12),'sin')*env(T(0.12),0.005,20)*0.5) for i in range(12)])),
('Pixel · glitch',mix(*[(i*0.05,tone([60,72,67,79,64,76,71,83][i%8],0.06,10,'sq')*0.3) for i in range(16)])),
('Sprocket · bolt barrage',mix(*[(i*0.13,sum(np.sin(2*np.pi*f*T(0.25)) for f in (900+i*60,2300+i*90))*env(T(0.25),0.001,18)*0.4) for i in range(6)])),
('Kit · spring traps',mix(*[(i*0.3,boing()*0.6) for i in range(3)])),
('Bulwark · wall slide',mix((0,lp(N(0.9),500)*env(T(0.9),0.005,4)*1.5),(0,np.sin(2*np.pi*45*T(0.9))*env(T(0.9),0.002,4)))),
('Vex · upside-down gravity',mix((0,osc(800-600*T(1.0),T(1.0),'sin')*0.3*np.sin(np.pi*T(1.0))),(0,bp(N(1.0),400,3000)[::-1]*np.linspace(0,1,int(SR))**2*0.5))),
('Nimbus · late lift',mix((0,bp(N(1.0),600,3500)*np.sin(np.pi*T(1.0))*0.5),(0.2,osc(400+500*T(0.6)/0.6,T(0.6),'tri')*np.sin(np.pi*T(0.6)/0.6)*0.3))),
('Ember · heat rush',mix((0,lp(N(1.1),1800)*np.minimum(1,T(1.1)/0.2)*np.exp(-T(1.1)*2)),(0,osc(80+40*T(1.1),T(1.1),'saw')*0.15*np.exp(-T(1.1)*2)))),
('Cortex · dash pulse',mix(*[(i*0.4,mix((0,osc(600+2000*T(0.15)/0.15,T(0.15),'sin')*0.3),(0,hp(N(0.15),3000)*np.sin(np.pi*T(0.15)/0.15)*0.5))) for i in range(3)])),
('Zenith · rewind 2 gates',mix((0,osc(900-700*T(0.9)/0.9+60*np.sin(2*np.pi*12*T(0.9)),T(0.9),'saw')*0.25*np.sin(np.pi*T(0.9)/0.9)),(0,bp(N(0.9),1000,5000)*0.2*np.sin(np.pi*T(0.9)/0.9)))),
('Argo · heavy gravity',mix((0,np.sin(2*np.pi*np.cumsum(90*np.exp(-T(1.0)*1.5)+30)/SR)*env(T(1.0),0.01,2.5)),(0.02,lp(N(0.4),300)*env(T(0.4),0.002,10)))),
('Sovereign · darkness',mix((0,(osc(55,T(1.8),'saw')*0.4+osc(82.7,T(1.8),'saw')*0.3)),)*np.minimum(1,T(1.8)/0.8)*np.exp(-np.maximum(0,T(1.8)-1.0)*3)),
('Halo · orbs',mix(*[(i*0.18,chime([88,91,95][i],1.0,3)*0.6) for i in range(3)],(0,bp(N(1.0),3000,9000)*np.sin(np.pi*T(1.0))*0.1))),
]
for n,x in E: add('Rival effects (each plays when it hits you)',n,lp(x,9000) if n.startswith('Sovereign') else x)
