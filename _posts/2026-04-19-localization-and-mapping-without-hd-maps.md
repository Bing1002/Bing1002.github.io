---
title: "Camera, Lidar, Radar: Localizing Without an HD Map"
excerpt: "People cross a continent with a voice, a few signs, and their eyes. What a self-driving truck can learn from that about maps, sensors, and scale."
date: 2026-04-19 14:00:00 -0400
last_modified_at: 2026-12-28
permalink: /posts/2026/04/localization-without-hd-maps/
tags:
  - localization
  - mapping
  - sensors
guide: mapless
---

## The core problem

A vehicle senses only *here* and *now*. Driving also needs *there* and *before*: the exit two miles ahead, the lane behind the truck, the rule that no sensor can see. A map supplies them. It is the memory of everyone who came this way earlier.

<div class="core">
  <p>Given what I sense and what I remember, where am I, and what lies ahead?</p>
  <div>$$\underbrace{\text{belief}}_{\text{place and surroundings}}\;\propto\;\underbrace{\text{evidence}}_{\text{sensors, fresh but short-sighted}}\;\times\;\underbrace{\text{memory}}_{\text{map, far-sighted but aging}}$$</div>
</div>

- **What physics gives.** Waves that return from nearby surfaces, a few hundred meters at best.
- **What is missing.** Everything hidden, everything distant, and every rule.
- **What cannot be avoided.** The world changes, so every memory grows old.

An HD map remembers nearly everything, to the centimeter. That works, and it is expensive to keep true. So the useful question is not *map or no map*. It is **how little can we remember and still drive well?**

People answered it long ago.

## How a person does it

Nobody has an HD map in their head. A driver crosses a country with a voice that says *in two miles, keep right*, a green sign that says which lanes, and two eyes on the paint and the brake lights.

{% include mapless/human.html %}

The road was built for this. In the United States, a major exit is usually announced [two miles ahead, then one mile, then half a mile](https://mutcd.fhwa.dot.gov/htm/2009/part2/part2e.htm){% include geometry/cite.html k="mutcd" %}. That is a hierarchical map, written on steel.

Notice how precision changes with distance. Far away, being right to a hundred meters is plenty. Close up, centimeters matter, but only **relative to what is in view**. No driver knows their latitude. They know they are a little left of center.

The mathematics agrees. Look at what it takes to follow a lane.

<div class="eq">
<p>All it takes to follow a lane</p>
<div>$$\begin{aligned}\text{steer}\;&amp;=\;L\,\kappa\;-\;k_1\,\class{hue-a}{e_y}\;-\;k_2\,\class{hue-a}{e_\psi}\\[5pt]\text{speed up}\;&amp;=\;k_3\,\big(\class{hue-b}{g}-(g_0+T v)\big)\;+\;k_4\,\class{hue-b}{\dot g}\end{aligned}$$</div>
<dl>
<dt>$\class{hue-a}{e_y,\ e_\psi}$</dt><dd>offset from the lane center, and angle to it</dd>
<dt>$\kappa,\ L$</dt><dd>curve of the lane ahead, and wheelbase</dd>
<dt>$\class{hue-b}{g,\ \dot g}$</dt><dd>gap to the vehicle ahead, and how fast it changes</dd>
<dt>$g_0,\ T$</dt><dd>smallest gap, and following time</dd>
</dl>
</div>

Every quantity is measured from the vehicle itself. Position on the globe does not appear.

{% include geometry/motion.html id="relative" h="262" title="Do you need to know where you are to stay in your lane?" alt="Two trucks have the same poor position fix. One steers by the fix and leaves its lane. The other steers by the paint and stays centered." note="A simulation. Both fixes wander by about a meter. Lanes are 3.6 m wide and the trucks 2.6 m." %}

This separates two questions that HD maps had fused together. **Where to go** needs a map, and forgives large errors. **How to stay** needs eyes, and forgives none. Kodiak, a trucking company, puts it as a rule: when the two disagree, the truck [trusts its eyes, not its memory](https://medium.com/kodiak-robotics/kodiak-sparse-maps-doing-more-with-less-eb531c756f8a){% include geometry/cite.html k="kodiak" %}.

Navigate by the map. Drive by what you see.
{: .takeaway}

## What should the map hold?

If eyes do the steering, the map can shrink to what eyes cannot do.

### Why eyes are not enough

Compare two distances: how far the truck can see, and how much road it needs in order to act.

<div class="eq">
<p>When do eyes come too late?</p>
<div>$$\underbrace{v\,t_{\text{react}}+\frac{v^{2}-v_{\text{new}}^{2}}{2\,a}}_{\text{road needed to act}}\;>\;\underbrace{\class{hue-a}{d_{\text{see}}}}_{\text{road in view}}\quad\Longrightarrow\quad\text{it must be remembered}$$</div>
<dl>
<dt>$v,\ v_{\text{new}}$</dt><dd>speed now, and the speed that is needed</dd>
<dt>$a$</dt><dd>how hard the truck may brake</dd>
<dt>$\class{hue-a}{d_{\text{see}}}$</dt><dd>about 250 m on a clear, straight road, and much less in a bend</dd>
</dl>
</div>

{% include mapless/reach.html %}

Stopping for an obstacle fits within view. An exit, a hill, or a closed road does not. Signs help, but a sign is itself a small map, and another truck may hide it.

So a map does not give better sight. It gives **more time**. That makes a simple test for everything in it: keep what must be known before it can be seen.

What passes the test forms a hierarchy, like the driver's own.

{% include mapless/layers.html %}

An **HD map** adds the bottom layer. A **light map** stops above it. A **coarse map** is only the top. Driving **mapless** usually means keeping just that one.

### What exactly is stored?

Start from what is unknown. The truck must find three numbers, **along** the road, **sideways**, and **heading**. It must also know what it may do next. Everything in the map should serve one of these. If it serves none, leave it out.

{% include mapless/receipt.html %}

### As numbers, not as text

Text formats such as XML and JSON are good for exchanging maps and for checking them by eye. A moving truck needs something smaller and faster. On board, a map is a set of **binary tiles**: fixed records, one after another, that can be read without any parsing.

{% include mapless/record.html %}

Every element has a record like this, and a calculation that uses it.

| Element | One record | What the truck computes with it |
| --- | --- | --- |
| Lane line, road edge | A point every 20 m: x, y, z as 16-bit centimeters. One byte for solid or dashed | Joins the points into a curve, moves it into its own view, and subtracts the line it sees. Result: *0.18 m left, 0.3° off* |
| Lanes and links | Two lane numbers and a kind: `8f3a.2 → 8f3b.2, continue` | Searches the graph for the route. Result: *be in lane 3 within 800 m* |
| Rules | Speed as one byte, `65`. Truck rules as on-off bits | Takes the lower of map and sign: min(65, 45) = *45* |
| Sign, overhead board | 20 bytes, as above | Predicts where it should appear, then measures the difference |
| Pole, post | 12 bytes: x, y, height, doubt | Pairs it with the nearest upright thing that lidar or radar finds |
| Bridge | Clearance `490` cm, limit `36300` kg | 4.90 − 4.11 m of truck = *0.79 m, pass*. If not, the link is removed from the route |
| Curve and grade | Every 50 m: curvature `0.00111` per meter, slope `−3.0`% | Gentle speed for the bend, √(0.98 / 0.00111) = *30 m/s*. Chooses a gear before the hill |
| Traffic light, stop line | Position, and the lanes it governs | Picks which light in the picture is *ours*. The camera reads its color |
| Place to stop | From `1320` to `1610` m, width `3.1` m | Keeps the nearest one wider than the truck ready at all times |
| Closure | Segment, closed lanes as bits `100`, start and end time | Drops those links while the clock is between the two times |
| Learned features, optional | 128 signed bytes every 10 m, and the network version | Compares them with live ones by a dot product, if the versions match |

<details class="deep" markdown="1">
<summary>Where each fact comes from</summary>

- **Lines and edges.** Cameras and lidar, averaged over many drives.
- **Links.** The paths that trucks actually take. No sensor can see a connection.
- **Rules.** Signs read along the way, and public records.
- **Signs, boards, and poles.** Cameras read them. Lidar and radar measure them.
- **Bridges.** A [public inventory](https://www.fhwa.dot.gov/bridge/nbi.cfm){% include geometry/cite.html k="nbi" %}, checked by lidar.
- **Curve and grade.** Motion sensors, averaged over drives.
- **Which lane a light governs.** How traffic behaves when it changes.
- **Places to stop.** Shoulder width from lidar, and past stops.
- **Closures.** Road agencies and other trucks.

</details>

What to leave out matters as much: trees, buildings, the texture of the road. With less in the map, there is [less that can be wrong](https://medium.com/kodiak-robotics/kodiak-sparse-maps-doing-more-with-less-eb531c756f8a).

Learned features are a different kind of memory. They come [later](#the-map-in-the-head).

Hills and curves deserve a closer look, because they matter far more to a truck than to a car.

<details class="deep" markdown="1">
<summary>Why a truck needs hills and curves</summary>

A full truck climbing a 6% grade cannot hold highway speed, whatever its driver wants.

<div class="eq">
<p>Why a hill belongs in a truck map</p>
<div>$$v_{\max}\;=\;\frac{\class{hue-a}{P}}{\class{hue-b}{m}\,g\,\sin\theta}\;=\;\frac{373\ \text{kW}}{36{,}300\cdot 9.81\cdot 0.06}\;\approx\;17\ \text{m/s}$$</div>
<dl>
<dt>$\class{hue-a}{P}$</dt><dd>engine power, 500 hp</dd>
<dt>$\class{hue-b}{m}$</dt><dd>weight of a full US truck, 80,000 lb</dd>
<dt>$\theta$</dt><dd>a 6% grade. Air and tires make it slower still</dd>
</dl>
</div>

Knowing the hill a mile early means building speed before it, or choosing a gear before the descent, where brakes can overheat.

Curves are worse. A loaded tanker [tips over at about 0.35 g](https://comt.ca/english/programs/trucking/Stability/UMTRI%20Rollover%20of%20Heavy%20Commercial%20Vehicles%201999.pdf){% include geometry/cite.html k="umtri" %} of sideways pull.

<div class="eq">
<p>Why a curve belongs in a truck map</p>
<div>$$v_{\max}\;=\;\sqrt{\class{hue-a}{a_y}\,\class{hue-b}{R}}\;=\;\sqrt{0.35\cdot 9.81\cdot 100}\;\approx\;19\ \text{m/s}$$</div>
<dl>
<dt>$\class{hue-a}{a_y}$</dt><dd>sideways pull at which a loaded tanker tips, about 0.35 g</dd>
<dt>$\class{hue-b}{R}$</dt><dd>radius of the curve, 100 m</dd>
</dl>
</div>

That is the limit, not the goal. A ramp that hides behind a bend must be known in advance.

</details>

### Precise about what?

A common belief is that a good map must be accurate on the globe. Aurora, another trucking company, chose the opposite. Its map is made of small pieces, each about the size of a city block, and each is accurate [only within itself and to its neighbors](https://aurora.tech/newsroom/the-atlas-our-hd-mapping-system){% include geometry/cite.html k="atlas" %}. Forcing them all into one global frame would bend each piece to fit the others, and every update would disturb the whole.

Mobileye argues [the same](https://www.mobileye.com/blog/av-maps-vs-hd-maps/){% include geometry/cite.html k="avmap" %}: what counts is accuracy within about 200 m of the vehicle. Local truth is enough, and local truth can be repaired locally.

### Do we need one standard format?

Inside one truck, **no**. Only its own software reads that map. The bytes can be packed for speed, and changed next month.

Between organizations, **yes**. A closure is known to one road agency and needed by every fleet. Without a shared format, each source must be translated for each user.

{% include mapless/standard.html %}

What has to be shared is the **meaning**, even more than the bytes.

- **Units and origin.** Meters or feet, and measured from where?
- **Direction.** Which way does the lane run, and which side is left?
- **Names that last.** A closure in one map must land on the same road in another. Overture gives every feature [a stable identifier](https://docs.overturemaps.org/gers/){% include geometry/cite.html k="gers" %} for this.
- **Version, time, and doubt.** Without them, nobody can tell which of two maps to believe.

A standard has a price. It changes slowly, and it holds only what everyone could agree on. So use standards at the border, and stay free inside. No single format covers every border.

<details class="deep" markdown="1">
<summary>Common formats, and what each is good at</summary>

| Purpose | Format | What it is good at |
| --- | --- | --- |
| Streets of the world | [Overture](https://docs.overturemaps.org/guides/transportation/){% include geometry/cite.html k="over" %}, OpenStreetMap | Open, global, a graph of roads |
| Lanes and rules | [Lanelet2](https://github.com/fzi-forschungszentrum-informatik/Lanelet2){% include geometry/cite.html k="ll2" %} | Left and right edges, links, and traffic rules, ready for planning |
| Simulation | [OpenDRIVE](https://www.asam.net/standards/detail/opendrive/){% include geometry/cite.html k="odr" %} | Smooth road geometry that simulators can exchange |
| Delivery to vehicles | [NDS](https://nds-association.org/){% include geometry/cite.html k="nds" %} | An automotive standard for storing and serving map data |
| Inside the vehicle | [ADASIS](https://adasis.org/){% include geometry/cite.html k="adasis" %} | Sends only the road ahead, the *horizon*, to other systems |
| Work zones | [WZDx](https://www.volpe.dot.gov/news/enhanced-work-zone-data-exchange-program-improves-roadway-safety){% include geometry/cite.html k="wzdx" %} | Public closures, with 40 feeds across the US by June 2026 |

</details>

Whatever the format, a tile should read like a short report once it is decoded. This is the tile used in the example below.

~~~text
tile 8f3a      version 12, confirmed 2 hours ago by 14 trucks
  covers       1,000 m to 1,500 m along the road
  next         8f3b, all lanes continue
  lanes        3, the right one leaves for exit 42 at 1,900 m
  lines        6 curves, 26 points each, good to 6 cm
  rules        65 mph, trucks keep right
  profile      curvature 0.00111 per m, grade -3.0%
  landmarks    board 1,118.0 m    pole 1,198.0 m    sign 1,236.0 m
  size         1.2 KB
~~~

Three things in it are easy to forget: a **version**, an **age**, and a **doubt**.

With less in the map, there is less that can be wrong.
{: .takeaway}

## Three waves, three truths

With less memory, the sensors must carry more. All three send or receive waves. Most of what they can do follows from one number, the **wavelength**.

{% include mapless/waves.html %}

A wave passes a droplet much smaller than itself, and scatters from one that is larger. Light waves are about ten times shorter than a fog droplet, so fog stops them. Radar waves are hundreds of times longer, and fog barely exists for them. Only heavy rain, with drops of a millimeter or more, begins to weaken them.

The same number sets the price. A beam can be no sharper than its wavelength divided by its opening.

<div class="eq">
<p>How sharp can an antenna or a lens be?</p>
<div>$$\theta\;\approx\;\frac{\class{hue-a}{\lambda}}{\class{hue-b}{D}},\qquad \frac{3.9\ \text{mm}}{100\ \text{mm}}\approx 2.2^{\circ}\quad\text{for radar}$$</div>
<dl>
<dt>$\class{hue-a}{\lambda}$</dt><dd>wavelength</dd>
<dt>$\class{hue-b}{D}$</dt><dd>width of the antenna or lens</dd>
<dt>$\theta$</dt><dd>width of the beam</dd>
</dl>
</div>

At 100 m, that is a blur four meters wide, more than a lane. The wave that sees through fog cannot see detail. **Nobody can buy a way around this.** It is why vehicles carry more than one sensor.

| | Camera | Lidar | Radar |
| --- | --- | --- | --- |
| Measures | Direction and color | Direction and distance | Distance and speed, rough direction |
| Finds on a map | Paint, signs, lights | Curbs, poles, walls | Guardrails, bridges, posts |
| Goes blind in | Darkness, glare | Dense fog, heavy spray | Rarely |
| Is fooled by | Shadows, wet reflections | Long uniform walls | Echoes that bounce twice |

Lidar is tougher than its reputation. In a year of tests in Toronto, it stayed the most accurate of the systems compared, [even in a snowstorm](https://arxiv.org/abs/2203.10174){% include geometry/cite.html k="ready" %}.

### Speed from a single glance

Radar has a gift the others lack. An echo from something approaching comes back at a higher pitch, so a single scan holds the speed of every point. Things fixed to the ground give away the speed of the radar itself.

{% include geometry/motion.html id="doppler" h="250" title="How can radar feel its own speed?" alt="A radar sweeps across a scene. Fixed objects fall on a smooth curve of speed against angle. Moving cars lie off the curve." note="A simulated scan with noise. The curve is fitted to the points that agree with each other." %}

No tracking, no matching between frames, and it works in fog.

<details class="deep" markdown="1">
<summary>The physics of range and speed</summary>

<div class="eq">
<p>Distance from time, speed from pitch</p>
<div>$$R\;=\;\frac{c\,\class{hue-a}{\Delta t}}{2},\qquad v_r\;=\;\frac{\lambda\,\class{hue-b}{f_D}}{2}$$</div>
<dl>
<dt>$\class{hue-a}{\Delta t}$</dt><dd>round trip time of a pulse. 2 cm is 0.13 billionths of a second</dd>
<dt>$\class{hue-b}{f_D}$</dt><dd>shift in pitch of the echo. At 77 GHz, 1 m/s shifts it by about 510 Hz</dd>
</dl>
</div>

For each echo from a fixed object, the radar's own motion gives one equation.

<div class="eq">
<p>One echo, one equation</p>
<div>$$v_r^{(i)}\;=\;-\big(\class{hue-a}{v_x}\cos\theta_i+\class{hue-a}{v_y}\sin\theta_i\big)$$</div>
<dl>
<dt>$\class{hue-a}{v_x,\ v_y}$</dt><dd>the radar's own velocity</dd>
<dt>$\theta_i$</dt><dd>direction of a thing that is fixed to the ground</dd>
</dl>
</div>

Two unknowns and dozens of echoes make the answer firm. Moving cars disagree with the rest and are rejected. If every echo comes from straight ahead, $\sin\theta$ is near zero, and sideways speed cannot be known.

</details>

Sensors are worth combining when they fail for different reasons.
{: .takeaway}

## Where am I?

Localization has two halves. Motion sensors carry you forward smoothly, and their errors add up. A map cannot tell you how you moved, but it never drifts. Join them, and each repairs the other. The [article on visual odometry]({{ '/research/visual-odometry/' | relative_url }}) covers the first half. Here is the second.

{% include mapless/fuse.html %}

**Remember what this is for.** The answer chooses the lane and the exit. It does not steer.

A phone's satellite position is good to [about 5 m](https://www.gps.gov/gps-accuracy){% include geometry/cite.html k="gps" %} under open sky, and worse near buildings. A lane is under 4 m wide. So satellites can choose the road, but not the lane.

### Even a street map can find you

It seems that a coarse map could give only a coarse position. Watch what happens when the vehicle moves.

{% include geometry/motion.html id="streets" h="246" title="Can a street map find you without satellites?" alt="A small town map covered with possible positions. As the car drives and turns, impossible positions disappear until one is left on the car." note="A real calculation. The car knows only how far it has driven and how much it has turned. The town is invented." %}

One moment tells you almost nothing. A *history* is nearly unique. The same idea works with images. [OrienterNet](https://arxiv.org/abs/2304.02009){% include geometry/cite.html k="orienter" %} compares a photo with an ordinary street map, and its successor [OSMLoc](https://arxiv.org/html/2411.08665){% include geometry/cite.html k="osmloc" %} lands within 5 m for 59% of single photos.

### Sideways is easy, forward is hard

Drive down a straight road. The lane lines tell you exactly how far left or right you are. They look the same ten meters later, so they say nothing about how far along you are. For that you need something that stands *across* the road: a sign, a pole, a bridge.

The numbers agree. Matching cameras to a map of lanes, crossings, and road edges, [RTMap](https://arxiv.org/html/2507.00980){% include geometry/cite.html k="rtmap" %} errs by 12 cm sideways and 59 cm along the road. Luckily, driving is more forgiving in that direction. Staying in the lane needs centimeters. Arriving at an exit does not.

{% include mapless/ladder.html %}

So a light map does not need everything. It needs lines for sideways, and a few landmarks for forward.

<details class="deep" markdown="1">
<summary>Localization in equations</summary>

Everything above is one rule, applied again and again.

<div class="eq">
<p>Where am I, and what is around me?</p>
<div>$$\begin{aligned}p\big(\class{hue-a}{x_t},\,\class{hue-b}{m}\mid z_{1:t},u_{1:t}\big)\;\propto\;&amp;\underbrace{p(z_t\mid \class{hue-a}{x_t},\class{hue-b}{m})}_{\text{what I see now}}\\[6pt]\times\;&amp;\underbrace{\int p(\class{hue-a}{x_t}\mid x_{t-1},u_t)\;p(x_{t-1},\class{hue-b}{m}\mid z_{1:t-1},u_{1:t-1})\,dx_{t-1}}_{\text{what I believed, carried forward}}\end{aligned}$$</div>
<dl>
<dt>$\class{hue-a}{x_t}$</dt><dd>where the vehicle is, and which way it points</dd>
<dt>$\class{hue-b}{m}$</dt><dd>the map: roads, lanes, landmarks, rules</dd>
<dt>$z_t,\ u_t$</dt><dd>what the sensors see, and how the vehicle moved</dd>
</dl>
</div>

With an HD map, $m$ is known and only $x_t$ must be found. Without one, both must be found together, and an error in one leaks into the other. A light map lies between: part of $m$ is given, and the rest is estimated while driving.

What a match is worth can be computed.

<div class="eq">
<p>What each match can tell you</p>
<div>$$\Lambda\;=\;\sum_{k}J_k^{\top}\,\Sigma_k^{-1}\,J_k,\qquad \operatorname{cov}(\class{hue-a}{x})\approx\Lambda^{-1}$$</div>
<dl>
<dt>$J_k$</dt><dd>how observation k changes when the vehicle moves a little</dd>
<dt>$\Sigma_k$</dt><dd>how noisy that observation is</dd>
<dt>$\Lambda$</dt><dd>information. A direction with almost none is a direction you cannot know</dd>
</dl>
</div>

On a straight road with only lane lines, one direction of $\Lambda$ is almost empty. Adding a single signpost fills it. That is why a few landmarks are worth more than a thousand more points on the asphalt. A careful system checks this number, and trusts its motion sensors in the direction the map cannot see.

</details>

You do not need to remember everything to know where you are. You need to remember what is different here.
{: .takeaway}

## Driving with the map

Now follow one truck. It drives in the middle lane at 25 m/s, about 56 mph, and must leave at exit 42, at the 1,900 m mark. The ramp bends sharply at 2,200 m, behind a hillside. The same small map does four jobs.

| Job | Question | Taken from the map | Answer |
| --- | --- | --- | --- |
| **Route** | Which road, which lane? | Links, closures, clearances | Exit 42, from the right lane |
| **Locate** | Where am I on it? | Lines, signs, poles | 1,078.6 m, middle lane |
| **Look** | What should I see next? | Where signs stand, which light is ours | A pole in 119 m, on the right |
| **Plan** | When must I act? | Exits, curves, grades, limits | Move over by 1,325 m, slow from 1,931 m |

None of the four answers is a steering command.

### Route: which road, and which lane?

Lanes and links form a graph. Each link has a cost, and the route is the cheapest way through.

<div class="eq">
<p>What a road costs this truck</p>
<div>$$\text{cost}\;=\;\begin{cases}\dfrac{\text{length}}{\text{speed}}+\text{delay}&amp;\text{if the truck fits and the lane is open}\\[8pt] \class{hue-b}{\infty}&amp;\text{if not}\end{cases}$$</div>
</div>

Suppose exit 43 would be 20 seconds faster, but the road behind it passes under a bridge of 4.05 m. This truck is 4.11 m tall. The cost becomes infinite, and exit 42 wins. No camera could have said so, because the bridge is miles away.

The search runs over lanes, not only roads. So it also says that the middle lane does not reach the exit, and the right lane does.

### Locate: where am I on it?

A plan in the map is useless until the truck knows its own place there. Many times a second, it does the following.

1. **Load.** Tiles for the next two kilometers sit in memory, about 5 KB.
2. **Predict.** Take a sign from its record, and compute where it should appear.
3. **Compare.** Find it in the image, and measure the difference.
4. **Correct.** Shift the believed position by that difference, weighed by doubt.

<div class="eq">
<p>Where should the sign appear?</p>
<div>$$\begin{aligned}\begin{bmatrix}X\\Y\\Z\end{bmatrix}\;&amp;=\;R^{\top}\big(\class{hue-b}{p_{\text{map}}}-\class{hue-a}{x_{\text{truck}}}\big)\;=\;\begin{bmatrix}1.5\\4.0\\36.4\end{bmatrix}\text{m}\\[6pt] u\;&amp;=\;f\,\frac{X}{Z}\;=\;3105\cdot\frac{1.5}{36.4}\;=\;128\ \text{px left}\\[4pt] v\;&amp;=\;f\,\frac{Y}{Z}\;=\;3105\cdot\frac{4.0}{36.4}\;=\;341\ \text{px up}\end{aligned}$$</div>
<dl>
<dt>$\class{hue-b}{p_{\text{map}}}$</dt><dd>the sign, read from the tile</dd>
<dt>$\class{hue-a}{x_{\text{truck}},\ R}$</dt><dd>where the truck believes it is, and its heading</dd>
<dt>$X, Y, Z$</dt><dd>the sign as the camera sees it: left, up, ahead</dd>
<dt>$f$</dt><dd>focal length: a 2,896-pixel image with a 50° view</dd>
</dl>
</div>

The camera finds the board at 118 pixels left and 314 up. It is closer to the center than expected, so it must be farther away. Lidar confirms 39.5 m, not 36.4.

**Ten seconds, in numbers.** The truck carries the tile shown above. Every number below comes from one small simulation, the same one that is animated.

**First, which lane?** A satellite fix says it is 2.3 m right of the left lane's center, give or take 1.5 m. Lanes are 3.6 m wide, so left and middle are both possible. Then the camera sees dashed lines on both sides. The map says the left lane has a solid line on its left.

<div class="eq">
<p>Which lane am I in?</p>
<div>$$\begin{aligned}&amp;\underbrace{(0.31,\;0.69,\;0.00)}_{\text{satellite fix}}\;\times\;\underbrace{(0.05,\;0.90,\;0.05)}_{\text{dashed on both sides}}\\[6pt]&amp;\longrightarrow\;(0.02,\;\class{hue-a}{0.98},\;0.00)\end{aligned}$$</div>
<dl>
<dt>$(\cdot,\cdot,\cdot)$</dt><dd>chance of the left, middle, and right lane. Multiply, then rescale to add up to one</dd>
</dl>
</div>

Two weak clues, and the lane is known. The paint then holds the truck to about 2 cm sideways, measured from the paint itself.

**Then, how far along?** Wheels count distance, but the start was uncertain. After three seconds the truck believes it is at 1,081.6 m, give or take 2.3 m. The map holds an overhead sign at 1,118.0 m, so it should be 36.4 m ahead. Lidar measures 39.5 m.

<div class="eq">
<p>One sign, one correction</p>
<div>$$\begin{aligned}\text{surprise}\;&amp;=\;\underbrace{36.4}_{\text{expected}}-\underbrace{39.5}_{\text{measured}}\;=\;-3.1\ \text{m}\\[4pt] \class{hue-a}{K}\;&amp;=\;\frac{\sigma^{2}}{\sigma^{2}+r^{2}}\;=\;\frac{2.31^{2}}{2.31^{2}+0.23^{2}}\;=\;0.99\\[4pt] \text{new place}\;&amp;=\;1081.6+\class{hue-a}{0.99}\,(-3.1)\;=\;1078.6\ \text{m}\\[4pt] \text{new doubt}\;&amp;=\;\sqrt{1-\class{hue-a}{0.99}}\;\cdot 2.31\;=\;0.23\ \text{m}\end{aligned}$$</div>
<dl>
<dt>$\sigma$</dt><dd>doubt before the sign, 2.31 m</dd>
<dt>$r$</dt><dd>doubt of the sighting itself: 0.12 m from the sensor and 0.20 m from the map</dd>
<dt>$\class{hue-a}{K}$</dt><dd>how much of the surprise to believe</dd>
</dl>
</div>

One look at a record of 20 bytes, and the doubt is ten times smaller.

{% include geometry/motion.html id="tenseconds" h="292" title="What happens in ten seconds?" alt="A truck drives 250 meters. Its uncertainty along the road shrinks when it sees a sign and a pole. Its uncertainty across the road stays small except while a truck hides the lines. A moved sign is rejected." note="A real calculation, the same one as in the text. The cloud is stretched so it can be seen. The lower plot shows doubt on a log scale: orange along the road, green sideways." %}

| Time | What happens | Doubt along | Doubt sideways |
| ---: | --- | ---: | ---: |
| 0.5 s | Lines found, lane settled | 3.0 m | 3 cm |
| 3.1 s | Before the overhead sign | 2.3 m | 2 cm |
| 3.2 s | Sign matched | **0.23 m** | 2 cm |
| 6.3 s | Another truck has hidden the lines for 1.5 s | 0.67 m | 15 cm |
| 6.4 s | Pole matched | **0.22 m** | 16 cm |
| 8.1 s | A sign in the wrong place, ignored | 0.35 m | 2 cm |
| 10.0 s | Still driving | 0.51 m | 2 cm |

Between landmarks, the doubt along the road grows by 8 to 14 cm each second, because no wheel is perfect. So landmarks every few hundred meters keep it within a meter or two. That is far better than an exit requires.

**And when the map is wrong?** At 8 seconds the truck expects a sign in 34.5 m and finds one at 39.2 m.

<div class="eq">
<p>Too surprising to be true</p>
<div>$$\frac{|34.5-39.2|}{\sqrt{0.34^{2}+0.23^{2}}}\;=\;\frac{4.6}{0.42}\;\approx\;11\;>\;3$$</div>
<dl>
<dt>$\text{top}$</dt><dd>the surprise, in meters</dd>
<dt>$\text{bottom}$</dt><dd>the largest error that chance would normally produce</dd>
</dl>
</div>

An error eleven times larger than chance allows is not noise. The truck ignores the sign, keeps its position, and reports the difference. That report is how the map gets repaired.

### Look: what should I see next?

Once the place is known, the map works in the other direction. It tells the eyes what to expect. The camera searches a small window instead of the whole image. At the end of a ramp, where several traffic lights are in view, the link says which one is ours.

*Not* seeing something is news as well. If a sign should be there and is not, either the truck is lost or the map is old. Both are reasons to be careful.

### Plan: when must I act?

Now the map turns into time. Two numbers matter, and both are found by working backward.

<div class="eq">
<p>When to act</p>
<div>$$\begin{aligned}\text{change lanes by}\;&amp;=\;\underbrace{1900}_{\text{exit}}-25\cdot(\underbrace{15}_{\text{find a gap}}+\underbrace{8}_{\text{move over}})\;=\;\class{hue-a}{1325\ \text{m}}\\[6pt] \text{slow down from}\;&amp;=\;\underbrace{2200}_{\text{bend}}-\frac{25^{2}-9.9^{2}}{2\cdot 0.98}\;=\;\class{hue-a}{1931\ \text{m}}\end{aligned}$$</div>
<dl>
<dt>$9.9$</dt><dd>gentle speed for the bend in m/s, from its radius of 100 m in the map</dd>
<dt>$0.98$</dt><dd>gentle braking, one tenth of gravity</dd>
</dl>
</div>

{% include geometry/motion.html id="foresight" h="298" title="What does the map buy?" alt="Two trucks approach a hidden bend. The one with a map slows early and gently. The other sees the bend late and brakes almost three times as hard." note="A simulation with the numbers above. The second truck sees 120 m into the bend and needs one second to react." %}

Without the map, the truck has 95 m left after it reacts. It must brake at 2.8 m/s², almost three times as hard, with a full load, perhaps in the rain.

Notice how little precision this takes. An error of 10 m along the road moves either decision by 0.4 seconds. **That is why a light map is enough.**

### What the planner receives

In the end, all four jobs become a short message about the road ahead. The industry calls it a [horizon](https://adasis.org/).

~~~text
now          1,078.6 m, middle lane, doubt 0.23 m
route        be in the right lane by 1,325 m, leave at 1,900 m
speed        65 mph limit, slow from 1,931 m to 22 mph at 2,200 m
expect       pole in 119 m, on the right
closures     none reported
map          version 12, confirmed 2 hours ago
~~~

The planner combines this with what the sensors see: the lines, the gap, the truck in the next lane. The message says what is wanted. The sensors say what is possible.

And if the map is missing? The truck can still keep its lane and its distance, and read the signs. What it loses is foresight. So it should drive slower, leave more room, and if it finds out too late, miss the exit and take the next one.

The map does not drive. It buys time.
{: .takeaway}

## What lies ahead?

If the lanes are not in memory, they must be drawn while driving. This is **online mapping**, and it produces a **local map**: a hundred meters or so around the vehicle, rebuilt many times a second, and forgotten behind it.

{% include mapless/online.html %}

The sensors meet in one view from above. Each brings what it knows best: paint from cameras, height from lidar, distant metal from radar. A short memory fills the holes behind passing trucks. A decoder then writes each line as a list of points, because a planner needs lines, not colored pixels.

### A little memory goes a long way

A sensor sees a gap in the paint. A coarse map knows that a road branches there. Adding an ordinary street map improved lane and connection prediction by [up to 60%](https://arxiv.org/abs/2311.04079){% include geometry/cite.html k="smerf" %} in one study. A satellite image helps more. [ReSMap](https://arxiv.org/html/2611.04352){% include geometry/cite.html k="resmap" %} scores 54.9 with cameras and satellite images, where a strong camera-only system scores 40.3. With every camera switched off, it still scores 33.

### Was it seeing, or remembering?

For years, online mapping looked nearly solved. Then researchers checked where the test data came from. In a popular benchmark, nuScenes, [over 80% of the test samples](https://arxiv.org/abs/2312.06420){% include geometry/cite.html k="leak" %} lay within 5 m of a place seen in training. The networks were not only reading the road. They were **recalling a map hidden in their own weights**. On new places, some lost more than 45 points.

Whole driving systems do it too. In one 2026 study, researchers [took the cameras away](https://arxiv.org/abs/2608.31029){% include geometry/cite.html k="dom" %} and gave the network only memories of earlier drives at the same place. On NAVSIM, a leading benchmark, it scored about as well as the best systems that could see. On two other tests it did much worse.

This is worth holding on to. Every "mapless" system has a memory somewhere. The question is whether you can inspect it, and update it.

A network that has seen the street before is also a map. It is just one that nobody can edit.
{: .takeaway}

## The map in the head

Leave a person in a strange city without a phone. For the first hour they are lost. By evening they can point toward the hotel, and try a shortcut they have never walked. Nobody gave them a map. They grew one.

The brain has a positioning system of its own. Finding its cells won [the Nobel Prize in 2014](https://www.nobelprize.org/prizes/medicine/2014/press-release/){% include geometry/cite.html k="nobel" %}. Most of what is known comes from rats and mice, and the parts look familiar.

| In the brain | What it does | In a truck |
| --- | --- | --- |
| Head direction cells | Act as a compass | Gyroscope |
| Grid cells | Fire at regular steps, like marks on a ruler | Wheel and motion sensors |
| Border cells | Fire near walls and edges | Lane lines, barriers |
| Place cells | Fire at one spot: *I know this place* | Matched landmarks |
| [Replay in sleep](https://doi.org/10.1126/science.8036517){% include geometry/cite.html k="replay" %} | Runs through the day again | Merging drives in the cloud |

Even the errors are alike. In a moving rodent, the grid [drifts with time and distance, and is corrected at a wall](https://doi.org/10.1016/j.neuron.2015.03.039){% include geometry/cite.html k="hard" %}. That is the ten-second example again, in living tissue.

### Few cells, many places

One cell for every place in the world would need far too many cells. Grid cells do something smarter. Each fires again and again at a fixed spacing, so alone it says little. Together, [a few spacings can name a vast number of places](https://pmc.ncbi.nlm.nih.gov/articles/PMC6670990){% include geometry/cite.html k="fiete" %}.

{% include geometry/motion.html id="rulers" h="270" title="How can repeating rulers name one place?" alt="Three rulers with marks every 7, 8, and 9 meters are laid over a 504 meter road. One ruler leaves 72 possible places, two leave 9, and three leave one." note="An exact calculation. Real grid cells form a two-dimensional pattern, and the ratios between their scales differ from these." %}

<div class="eq">
<p>A few cells, many places</p>
<div>$$\begin{aligned}\underbrace{7+8+9}_{\text{cells needed}}\;&amp;=\;\class{hue-a}{24}\\[4pt] \underbrace{7\times 8\times 9}_{\text{places told apart}}\;&amp;=\;\class{hue-b}{504}\end{aligned}$$</div>
</div>

One caution. Networks trained to navigate have been said to grow grid cells by themselves. A careful check found that they [usually do not, unless designed to](https://nips.cc/virtual/2022/poster/53619){% include geometry/cite.html k="nofree" %}. The brain is a source of ideas here, not proof.

### Three lessons

**Keep a graph of places, not one perfect picture.** In one experiment, people walked a virtual maze with hidden wormholes that turned them and moved them elsewhere. Such a space cannot be drawn on paper, and [nobody noticed](https://doi.org/10.1016/j.cognition.2017.05.020){% include geometry/cite.html k="worm" %}. Their memory seemed to hold local distances and connections, without forcing them to agree everywhere. Local truth was enough for them too.

**Keep the pattern apart from the place.** You have never seen the next interchange, but you know how interchanges work. The pattern belongs in the network, shared by all roads. The particular belongs in the map, tile by tile. This also cures the hidden map: a network should know *how roads work*, never *where they are*.

**Remember what comes next.** One theory holds that place cells describe a spot by [where it leads](https://doi.org/10.1038/nn.4650){% include geometry/cite.html k="pred" %}, not only by where it is.

<div class="eq">
<p>A place is where it leads</p>
<div>$$M\;=\;I+\gamma P+\gamma^{2}P^{2}+\cdots\;=\;(I-\gamma P)^{-1}$$</div>
<dl>
<dt>$P$</dt><dd>how often traffic goes from each place to each other place in one step</dd>
<dt>$\gamma$</dt><dd>how far ahead to look, between 0 and 1</dd>
<dt>$M$</dt><dd>for each place, what is likely to come soon</dd>
</dl>
</div>

A road map can do the same. *Traffic slows here at five. Trucks drift left before this bridge.* No survey vehicle would record that, and every experienced driver knows it.

### What the next map might be

{% include mapless/neural.html %}

Each tile holds two kinds of memory. **Facts** can be read, checked, and voted on. **Impressions** are learned numbers that help the network recognize a place and expect what it cannot yet see.

<div class="eq">
<p>Reading and writing a learned map</p>
<div>$$\begin{aligned}\text{recall}\quad&amp;\hat z\;=\;\operatorname{softmax}\!\Big(\frac{q\,\class{hue-b}{m}^{\top}}{\sqrt d}\Big)\,\class{hue-b}{m}\\[4pt] \text{write}\quad&amp;\class{hue-b}{m}\;\leftarrow\;\class{hue-b}{m}+\class{hue-a}{g}\,(z-\class{hue-b}{m})\end{aligned}$$</div>
<dl>
<dt>$q,\ z$</dt><dd>the question asked by the sensors, and what they see now</dd>
<dt>$\class{hue-b}{m}$</dt><dd>the numbers stored for this tile</dd>
<dt>$\class{hue-a}{g}$</dt><dd>how much of the surprise to keep, from 0 to 1</dd>
</dl>
</div>

The second line has the same form as the correction at the sign: old belief, plus a share of the surprise.

Parts of this exist. A [neural map prior](https://arxiv.org/abs/2304.08481){% include geometry/cite.html k="nmp" %} reads its memory with attention, and updates it on every pass. [HippoMapping](https://arxiv.org/abs/2612.41645){% include geometry/cite.html k="hippo" %}, from December 2026, combines models of all four cell types to build a graph of places from one camera, with no training.

Impressions have a price. They take about five times the space of the facts. Nobody can read them, and a new network may need all of them written again. So three rules should hold. No law or limit lives only in impressions. Facts overrule impressions. And what the eyes see now overrules both.

The network should know how roads work. The map should know this road. The eyes should know this moment.
{: .takeaway}

## Building a map that scales

A light map is small enough to be made by the trucks that use it. Each drive is a survey. The work moves to the cloud, and to the question of how to agree.

{% include mapless/cloud.html %}

### Collect

Trucks do not send video of every mile. They send what they detected: lines, signs, and where they themselves drove. Mobileye reports [about 10 KB per kilometer](https://www.mobileye.com/blog/the-why-and-how-of-making-hd-maps-for-automated-vehicles/){% include geometry/cite.html k="rem" %} from ordinary cars. Raw data is fetched only for places that look strange.

### Align

Every drive has its own small errors, so two drives never match. But they saw the same signs.

{% include geometry/motion.html id="stitch" h="246" title="How do many drives become one road?" alt="Five slightly different drawings of one road are tied together at shared signs. The ties pull tight and the drawings fall onto each other." note="A real calculation. Each drive keeps its own measured shape as well as it can while the shared signs are pulled together. Errors are exaggerated." %}

<details class="deep" markdown="1">
<summary>Alignment in one equation</summary>

<div class="eq">
<p>Laying many drives on each other</p>
<div>$$\min_{\class{hue-a}{x},\,\class{hue-b}{l}}\;\underbrace{\sum\big\|\class{hue-a}{x_{k+1}\ominus x_k}-u_k\big\|^{2}}_{\text{each drive bends little}}+\underbrace{\sum\big\|\class{hue-a}{x_k}\oplus z_{kj}-\class{hue-b}{l_j}\big\|^{2}}_{\text{same sign, same place}}+\underbrace{\sum\big\|\class{hue-a}{x_k}-g_k\big\|^{2}}_{\text{roughly on the globe}}$$</div>
<dl>
<dt>$\class{hue-a}{x_k}$</dt><dd>where a truck was at moment k</dd>
<dt>$\class{hue-b}{l_j}$</dt><dd>where sign or pole j stands</dd>
<dt>$u_k,\ z_{kj},\ g_k$</dt><dd>measured motion, sightings, and satellite fixes. Each term is divided by its expected error</dd>
</dl>
</div>

This is the same idea as [bundle adjustment]({{ '/research/structure-from-motion/' | relative_url }}), with signs instead of corners. It scales because it can be cut. Each stretch of road is solved alone, and neighbors only have to agree where they touch. A thousand machines can work at once, and a change in Texas never moves a lane in Ohio.

</details>

### Merge

Now the drives can vote.

{% include geometry/motion.html id="fleet" h="236" title="How do cheap cars make a good map?" alt="Noisy drawings of one lane line pile up. Their average approaches the true line, then stops improving at a small constant offset." note="A simulation. Each drive is off by about 0.6 m at random, and all share the same 8 cm error." %}

<div class="eq">
<p>The average of many cheap cars</p>
<div>$$\sigma_N^{2}\;=\;\underbrace{\frac{\class{hue-a}{\sigma^{2}}}{N}}_{\text{shrinks with every drive}}\;+\;\underbrace{\class{hue-b}{b^{2}}}_{\text{shared by all, stays}}$$</div>
<dl>
<dt>$\class{hue-a}{\sigma}$</dt><dd>random error of one drive</dd>
<dt>$\class{hue-b}{b}$</dt><dd>error every drive has in common, such as a wrong camera height</dd>
<dt>$N$</dt><dd>number of drives</dd>
</dl>
</div>

This is the promise of a fleet, and its limit. A hundred cheap sensors can beat an expensive one. A million with the same calibration mistake cannot. Work such as [CSMapping](https://arxiv.org/html/2512.03510){% include geometry/cite.html k="cs" %} makes the same point: quality does not rise with data by itself.

Links between lanes come from a simpler source. Watch where trucks actually go. If many of them flow from this lane to that ramp, the two are connected.

### Store and sync

{% include mapless/sizes.html %}

Weight decides what scales. The US Interstate system is [about 78,600 km](https://www.fhwa.dot.gov/policyinformation/pubs/our_nations_highways_2026/roads.cfm){% include geometry/cite.html k="fhwa" %} long. At the weight of a [compact lane map](https://arxiv.org/abs/2106.02527){% include geometry/cite.html k="roadmap" %}, all of it fits in 3 GB, about the size of one film. At lidar weight, it needs almost 7 TB.

So a truck can carry the whole network and never wait for a signal. Four habits keep it in step with the cloud.

- **Small tiles, each with a version.** Only changed tiles travel. Aurora compares its map store to [git](https://aurora.tech/newsroom/the-atlas-our-hd-mapping-system), the tool programmers use to track changes.
- **Never swap the road under the wheels.** New tiles take effect ahead, not here.
- **Two speeds.** An alert goes out in minutes. A change to the map waits for proof.
- **Work without the cloud.** An old map must make the truck more careful, not helpless.

### Maintain

Building a map is a project. Keeping it true is a way of life.

<div class="eq">
<p>How old can a map be?</p>
<div>$$P(\text{stale})\;=\;1-e^{-\class{hue-a}{\lambda}\class{hue-b}{T}},\qquad \class{hue-b}{T}\approx\frac{k}{\mu}$$</div>
<dl>
<dt>$\class{hue-a}{\lambda}$</dt><dd>how often a stretch of road changes</dd>
<dt>$\class{hue-b}{T}$</dt><dd>time until a change is confirmed</dd>
<dt>$\mu,\ k$</dt><dd>cars that pass per day, and how many must agree</dd>
</dl>
</div>

Freshness follows traffic. Here is a sense of scale. Counting both directions, the Interstates are some 157,000 km. If one truck covers 1,000 km a day, about 160 trucks could see all of it daily, if they spread out evenly. They never do, so a map should state how old each fact is.

And what should a truck do when the road and the map disagree?

{% include geometry/motion.html id="stale" h="196" title="What if the map is wrong?" alt="A lane line is repainted 1.3 meters away. A car that trusts the map steers between the old and the new line. A car that allows for change follows the new line." note="A real calculation in one dimension. The second car assumes a 2% chance that any mapped line has moved." %}

Averaging is right when both are honest measurements of the same thing. It is dangerous when one describes a road that no longer exists. A vehicle must first ask **whether** the map still holds, and only then how much to trust it.

This is harder than it sounds. On [Trust, but Verify](https://arxiv.org/abs/2212.07312){% include geometry/cite.html k="tbv" %}, a dataset of real road changes, RTMap reaches a balanced accuracy of 57%, where guessing gives 50%. A small map helps here too. With few facts, each contradiction stands out.

<details class="deep" markdown="1">
<summary>Deciding whether a map is old</summary>

Suppose each mapped line has a small chance $\pi$ of having moved. Compare two stories: the map is right and the sensor is noisy, or the road has changed.

<div class="eq">
<p>Evidence against a memory</p>
<div>$$P(\text{old}\mid z)=\frac{\pi\,\mathcal N\big(z;\class{hue-b}{m},\,\sigma_{\text{wide}}^{2}\big)}{\pi\,\mathcal N\big(z;\class{hue-b}{m},\,\sigma_{\text{wide}}^{2}\big)+(1-\pi)\,\mathcal N\big(z;\class{hue-b}{m},\,\sigma_{\text{map}}^{2}+\sigma_z^{2}\big)}$$</div>
<dl>
<dt>$z$</dt><dd>where the sensors see the line</dd>
<dt>$\class{hue-b}{m}$</dt><dd>where the map says it is</dd>
<dt>$\pi$</dt><dd>chance of a change before looking</dd>
</dl>
</div>

A small disagreement is blamed on noise. A large one is blamed on the map. The shift happens quickly, and the prior chance $\pi$ matters less than how far apart the two answers are.

</details>

The value of a map is not how much it knows. It is how soon it notices that it is wrong.
{: .takeaway}

## How the industry does it

Companies agree on the ingredients and differ on the amounts.

| Approach | Example | What is remembered |
| --- | --- | --- |
| Rich map, surveyed first | [Waymo](https://waymo.com/blog/2020/09/the-waymo-driver-handbook-mapping){% include geometry/cite.html k="waymo" %} | Lanes, signs, and limits, from its own lidar vehicles. Perception is meant to handle what has changed |
| Local map in pieces | Aurora, trucks | Sparse shapes for position, plus lanes and signs. Each piece updates alone |
| Sparse map | Kodiak, trucks | Lane edges, links, and limits, in kilobytes per mile. One driver mapped [5,400 miles](https://www.freightwaves.com/news/kodiak-robotics-goes-lightweight-on-mapping-for-autonomous-trucks){% include geometry/cite.html k="kodfw" %} |
| Light map from the crowd | Mobileye | Lines, landmarks, and how people really drive, from customers' cars |
| Lane map as a product | [TomTom](https://www.tomtom.com/newsroom/press-releases/general/129429267311461/tomtom-launches-orbis-lane-model-maps-for-fresh-lane-level-precision-at-scale/){% include geometry/cite.html k="tomtom" %} | Lane shapes and links. All of Germany was available in January 2026 |
| Map only where it is hard | [Li Auto, in 2023](https://finance.yahoo.com/news/global-china-autonomous-driving-map-120700268.html){% include geometry/cite.html k="cn" %} | Intersections, learned from the fleet. Roads between them were unmapped |
| No HD map | [Wayve](https://wayve.ai/){% include geometry/cite.html k="wayve" %} | By its account, none. The network's training is its memory |

The two ends seem to be moving toward each other. A rich map is of little use without perception that can overrule it. And Tesla, which long argued against detailed maps, is now [building its own]({{ '/posts/2026/06/tesla-autonomy-stack/' | relative_url }}).

## Metrics and state of the art

- **Error, sideways and along the road,** is the typical distance between estimated and true position. Keep them apart, because one matters much more.
- **Drift** is the error built up per distance driven, with no map.
- **mAP** scores a drawn map. A line counts as correct if it lies close enough to the true one, averaged over several limits up to 1.5 m.
- **Balanced accuracy** averages how often changes are caught and how often unchanged roads are left alone. Guessing gives 50%.

| Task | Test | Result | System |
| --- | --- | --- | --- |
| Lidar on a lidar map | Highway | 2 cm sideways, 3 cm along | [Cheng et al.](https://arxiv.org/html/2604.22040){% include geometry/cite.html k="hway" %} |
| Radar on a radar map | Boreas, all seasons | 12 cm overall, 5 cm sideways | [CFEAR-TR](https://arxiv.org/html/2603.06501){% include geometry/cite.html k="cfear" %} |
| Cameras on a lane map | nuScenes | 12 cm sideways, 59 cm along | RTMap |
| Radar on satellite images | Boreas | 1.8 m | [RadGeoLoc](https://arxiv.org/html/2610.27310){% include geometry/cite.html k="radgeo" %} |
| One photo on a street map | MGL, many cities | 59% within 5 m | OSMLoc |
| Radar with a gyroscope, no map | Boreas | 0.26% drift | DRO-G, listed by CFEAR-TR |
| Drawing the map, new places | nuScenes, 60 × 30 m | 54.9 mAP | ReSMap, with satellite images |
| Noticing a changed map | Trust, but Verify | 57% balanced accuracy | RTMap |

These are strong results from the papers cited here, as of December 2026. Most are reported by the systems' own authors.

Knowing where you are is nearly solved, if you have a good map. Knowing that the map has changed is not.
{: .takeaway}

## Application to self-driving trucks

A truck on a highway is close to the ideal case for a light map. The road network is small, the driving is mostly lane and distance, and the same trucks pass every day. It is also unforgiving. The vehicle is heavy, exits are far apart, and there may be no other way around.

### A recipe, borrowed from people

1. **Let the route speak early.** Early, vague, and repeated is better than late and exact.
2. **Confirm with a second source.** The map says exit 42. The sign says exit 42. Then change lanes.
3. **Take the stricter rule.** If the map says 65 and the sign says 45, drive 45.
4. **Slow down when they disagree.** A person in an unfamiliar place does exactly this.

One study of highway driving puts the need at [20 cm sideways](https://arxiv.org/html/2604.22040), and finds that methods relying on road brightness suffer after repaving, while those relying on shape hold up.

### How to scale

- **Grow by corridor, not by city.** Freight follows a few long roads. Each new one is mostly the same few pieces: lanes, merges, splits, exits.
- **Let the first truck warn the next.** Trucks follow each other along one road, so a work zone found at noon is known to the truck that arrives minutes later.
- **Read what is already public.** Road agencies publish planned closures. A sensor should confirm them, not discover them.
- **Make the map optional.** During training, remove it, shift it, and let it lie. A driver that has never seen a wrong map will believe one.
- **Test where nobody has driven.** Hold out whole regions, not random clips. Otherwise you measure memory.

The goal is a truck that drives *better* with a map, and still drives safely without one.

### When memory is wrong

In spring 2026, Waymo vehicles drove past ramp closure signs in Phoenix and between cones near San Francisco, into freeway construction zones. The company [recalled 3,871 systems](https://static.nhtsa.gov/odi/rcl/2026/RCLRPT-26E035-3773.pdf){% include geometry/cite.html k="recall" %}. According to the report, the software failed to recognize the zones or gave them too little priority. The remedy improved perception, and also the handling of closures that are planned in advance.

Both halves are the lesson. A planned closure is something to **know**. A cone in the lane is something to **see**. And when the two disagree, the road wins.

## What to remember

1. **Navigate by the map, drive by what you see.** Where to go forgives large errors. How to stay in the lane forgives none.
2. **Precision should be relative.** Accurate to the neighbors is enough. Accurate to the globe is a burden.
3. **Keep only what eyes cannot get in time.** The rest will only be wrong later.
4. **Wavelength is destiny.** Sharp waves are blocked by fog. Waves that pass fog are blurred.
5. **Cut the map into pieces.** Pieces can be built, checked, and repaired alone. That is what scales.
6. **Doubt the map before you weigh it.**
7. **Keep the pattern apart from the place.** The network should know how roads work. The map should know this road.

The best map is the smallest one that is still true.
{: .takeaway}

## References

{% include geometry/references.html %}
