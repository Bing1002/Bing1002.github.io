---
title: "The Evolution of Tesla FSD: From Rules to One Neural Network"
excerpt: "How seven years of architecture turned hand-written driving rules into a single network, from HydraNet to FSD v15.2."
date: 2026-06-21 16:00:00 -0400
last_modified_at: 2026-12-29
permalink: /posts/2026/06/tesla-autonomy-stack/
tags:
  - autonomous driving
  - perception
guide: tesla
---

## The core problem

Light falls on eight cameras. A moment later, the car must choose two numbers: how much to steer, and how much to speed up or slow down.

<div class="core">
  <p>Given light, choose motion.</p>
  <div>$$\underbrace{\text{billions of measurements}}_{\text{light, half a minute of it}}\;\longrightarrow\;\underbrace{\text{what matters}}_{\text{the hard part}}\;\longrightarrow\;\underbrace{(\text{steering},\ \text{acceleration})}_{\text{two numbers}}$$</div>
</div>

Driving is an act of **forgetting well**. A camera records direction, color, and brightness. It does not record distance, speed, or intention, and those are what a driver needs. Something must work them out, quickly, on a small computer.

At first, people wrote that something by hand. A rule for following the car ahead fits on one line.

<div class="eq">
<p>A driving rule, written by hand</p>
<div>$$a\;=\;k_1\big(\underbrace{\class{hue-a}{d}-(d_0+\tau\,v)}_{\text{is the gap right?}}\big)\;+\;k_2\big(\underbrace{\class{hue-b}{v_{\text{ahead}}}-v}_{\text{is it closing?}}\big)$$</div>
<dl>
<dt>$a$</dt><dd>how much to speed up or slow down</dd>
<dt>$\class{hue-a}{d}$</dt><dd>distance to the car ahead</dd>
<dt>$v,\ \class{hue-b}{v_{\text{ahead}}}$</dt><dd>my speed, and its speed</dd>
<dt>$d_0,\ \tau,\ k_1,\ k_2$</dt><dd>numbers an engineer picks</dd>
</dl>
</div>

This is a textbook form, and it works well on a highway. Then a car cuts in, a lane closes, a worker waves you through, and each case needs more code. Year by year, networks took it over.

## The evolution at a glance

{% include tesla/evolution.html %}

Read the picture from left to right. Each generation moved one more job from code to learning, and each did it for the same reason. **Whatever passes between two modules is a summary, and a summary throws something away.**

The terms you may have heard, from BEV to world model, are parts of one machine. Some live in the car. The others live on the ground, where the car is taught. So there are two stories here. One is the **driver**. The other is its **school**: the machine that finds mistakes, turns them into lessons, and tests the result.

{% include tesla/map.html %}

What the network learns from changed as much as the network. The input grew from one image to half a minute of driving. The label went from boxes drawn by people, to scenes rebuilt by machines, to what a good driver did, to a score.

{% include tesla/samples.html %}

*This article uses only public sources. Figures from Tesla's talks and release notes are the company's own claims. The equations are my way of writing down what the talks describe. Some details come from Tesla's patents. A patent is often published years after it is filed, and it shows what was tried, not what a car runs. So each one appears here by the year it was first filed.*

## 2019: One body, many heads

Tesla's first Autopilot, in 2014, saw the road through [a chip made by Mobileye](https://en.wikipedia.org/wiki/Tesla_Autopilot_hardware){% include geometry/cite.html k="wiki" %}. That partnership ended in 2016, and Tesla began to write its own vision.

Its network of this period was called HydraNet. Its idea was thrift. Finding cars, traffic lights, and lanes all begins the same way, with edges, textures, and shapes. So let one shared body do that work once, and let many small heads read from it.

{% include tesla/hydranet.html %}

In the version Tesla later showed, a backbone called RegNet shrinks the image in four steps. Early features know *where*, late features know *what*, and BiFPN lets them talk.

**How it learned.** The input was a single image from a customer's car. The label was a set of boxes and lines drawn on that image by a person, first at an outside firm, later in Tesla's own team, which had passed 1,000 people by 2021. The data had to be sharp, varied, and outlined the same way every time. One image rarely carries every label, so [each head learns only from the images marked for it]({{ '/posts/2026/01/multi-task-learning/' | relative_url }}). And because all heads share one body, improving one can harm another. Tesla trained everything together only [once in a while](https://www.youtube.com/watch?v=j0z4FweCy4M&t=3130s){% include geometry/cite.html k="ai21" %}. In between, it saved the body's features to disk, and each team tuned its own head from the saved copy. A full build meant [48 networks and 70,000 GPU hours](https://analyticsindiamag.com/ai-origins-evolution/teslas-karpathy-on-the-tech-behind-its-autopilot-project/){% include geometry/cite.html k="karp" %}.

**In the car.** That year Tesla also began to ship its own computer, now called Hardware 3. A neural network is mostly multiplication, so [the chip](https://venturebeat.com/business/tesla-claims-its-latest-self-driving-chip-is-six-times-more-powerful-than-its-rivals){% include geometry/cite.html k="chip" %} is mostly multipliers, set in a square grid and working on small 8-bit numbers.

<div class="eq">
<p>One accelerator, counted</p>
<div>$$\underbrace{96\times96}_{\text{multipliers}}\times\underbrace{2}_{\text{multiply, add}}\times\underbrace{2\times10^{9}\ \text{s}^{-1}}_{\text{clock}}\;\approx\;\class{hue-a}{37\ \text{trillion per second}}$$</div>
</div>

With two such grids on each of two chips, the total comes to the 144 trillion operations per second that Tesla advertised.

Small numbers have a price. Rounding is harmless until two choices are nearly tied, and then it can swap them. So what must be tested is the rounded network, on the chip, and by how it drives.

**Where it broke.** It worked on highways. In a parking lot, it fell apart. Each camera reported its own version of the world, and hand-written code had to reconcile them. The trouble is geometry. Seen from a camera at height $h$, one row of pixels covers more and more road as the distance grows.

<div class="eq">
<p>One pixel, measured on the road</p>
<div>$$Z=\frac{f\,h}{v}\qquad\Longrightarrow\qquad \class{hue-a}{\Delta Z}\;\approx\;\frac{\class{hue-b}{Z^{2}}}{f\,h}\,\Delta v$$</div>
<dl>
<dt>$Z$</dt><dd>distance to a point on a flat road</dd>
<dt>$v$</dt><dd>how far below the horizon it appears, in pixels</dd>
<dt>$f,\ h$</dt><dd>focal length in pixels, camera height in meters</dd>
</dl>
</div>

For a camera 1.5 m high with a 50° view, one pixel of error moves a curb 0.3 m at a distance of 25 m, and 1.2 m at 50 m. Eight cameras make eight such errors, and they disagree.

A picture is the wrong place to decide where things are.
{: .takeaway}

## 2021: One shared space, seen from above

The [next network](https://www.youtube.com/watch?v=j0z4FweCy4M&t=2924s){% include geometry/cite.html k="ai21" %} turned the question around. Instead of each camera reporting what it found, each place on the ground asks every camera what it saw. The answers fill a **bird's-eye view**, or BEV: a grid laid over the road, 20 by 80 cells, with 256 numbers in each. Tesla calls it vector space.

{% include geometry/motion.html id="query" h="300" title="Who sees this patch of ground?" alt="A square of ground moves around a car seen from above. Lines connect it to the cameras that can see it, and bars show how much each contributes." note="Camera directions are approximate, and the weights here come from a simple rule. In the car, attention learns them." %}

The asking is done by attention, the core of the [transformer](https://arxiv.org/abs/1706.03762){% include geometry/cite.html k="attn" %}. Queries come from the ground. Keys and values come from the images.

<div class="eq">
<p>Cross-attention, from cameras to ground</p>
<div>$$f_{\class{hue-a}{p}}\;=\;\sum_{\class{hue-b}{i}}\;\underbrace{\operatorname*{softmax}_{\class{hue-b}{i}}\!\left(\frac{\class{hue-a}{q_{p}}^{\top}\class{hue-b}{k_{i}}}{\sqrt{d}}\right)}_{\text{how relevant is this patch?}}\;\class{hue-b}{v_{i}}$$</div>
<dl>
<dt>$\class{hue-a}{p,\ q_p}$</dt><dd>a place on the ground, and the question it asks</dd>
<dt>$\class{hue-b}{i,\ k_i,\ v_i}$</dt><dd>an image patch in any camera, its key, and its content</dd>
<dt>$f_p$</dt><dd>the 256 numbers that describe the place</dd>
<dt>$d$</dt><dd>the length of a key, which keeps the scores in range</dd>
</dl>
</div>

Around that one step, Tesla built the network it showed in August 2021, in the months of FSD Beta v9 and v10.

{% include tesla/arch.html %}

| Tensor | Shape | What one cell means |
| --- | --- | --- |
| Raw image | 1280 × 960, 12 bit | Light arriving from one direction |
| Fine features | 160 × 120 × 64 | An 8-pixel patch: edges and texture |
| Coarse features | 20 × 15 × 512 | A 64-pixel patch: what kind of scene this is |
| Ground features | 20 × 80 × 256 | One patch of ground, in 256 numbers |
| Motion | 1 × 1 × 4 | How the car itself moved |
| Memory | 20 × 80 × 300 × 12 | The same patch at 12 past moments |

**The axes change meaning.** Before attention, moving along an axis means turning your head. After it, moving along an axis means walking across the ground. Distance, speed, and free space are simple only in the second world.

**The network remembers.** It stores features by time, every 27 milliseconds, and by distance traveled. The second kind matters at a red light. While you wait, a clock forgets the lane arrow you drove over earlier. An odometer does not. [Tesla's patent on this memory](https://patents.google.com/patent/US12789834B2/en){% include geometry/cite.html k="pmem" %} suggests saving every meter or so, and looking back 50 to 100 meters.

**It chooses where to stand.** Seen from high above, a car is a clear rectangle and a person is a dot. So [a companion patent](https://patents.google.com/patent/US20230057509A1/en){% include geometry/cite.html k="pcam" %} imagines two viewpoints: one 13 to 20 meters up for vehicles, and one at about a person's height for people on foot.

**Memory needs to know how the car moved.** At 30 m/s, a parked car slides 3 meters toward you every tenth of a second. Unless that is taken out, the past lands in the wrong place.

{% include geometry/motion.html id="egomotion" h="246" title="Who is moving?" alt="Two copies of a road seen from a moving car. In the first, twelve remembered positions of parked cars smear into trails while the car ahead looks still. In the second, the car's own motion has been removed, so parked cars are sharp points and only the car ahead leaves a trail." note="A geometric simulation. Both moving cars travel at 12 m/s, and the speeds are measured from the dots." %}

In 2021 the network was handed the car's motion and left to learn this correction. In 2022 the old features were moved first. Measuring that motion well is [a subject of its own]({{ '/research/visual-odometry/' | relative_url }}).
<figure>
<div class="video-embed"><iframe src="https://www.youtube-nocookie.com/embed/j0z4FweCy4M?start=2924" title="Tesla AI Day 2021, Tesla Vision section" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>
<figcaption>The original slides, presented by Andrej Karpathy at AI Day 2021.</figcaption>
</figure>

<details class="deep" markdown="1">
<summary>Inside the transformer and the memory</summary>

A transformer block repeats two moves. First each token looks at others, then each is processed alone.

{% include tesla/transformer.html %}

<div class="eq">
<p>One transformer block</p>
<div>$$\begin{aligned}\class{hue-a}{x}&amp;\leftarrow \class{hue-a}{x}+\operatorname{Attention}\big(\class{hue-a}{x},\;\class{hue-b}{c}\big)\\[4pt] \class{hue-a}{x}&amp;\leftarrow \class{hue-a}{x}+\operatorname{MLP}\big(\class{hue-a}{x}\big)\end{aligned}$$</div>
<dl>
<dt>$\class{hue-a}{x}$</dt><dd>the tokens being refined</dd>
<dt>$\class{hue-b}{c}$</dt><dd>what they may look at: each other, or the camera features</dd>
</dl>
</div>

Old features are first moved to where the car is now.

<div class="eq">
<p>Move the past to where the car is now</p>
<div>$$\class{hue-a}{p_{\text{now}}}\;=\;\underbrace{T_{\text{now}}^{-1}\,T_{\text{then}}}_{\text{how the car moved}}\;\class{hue-b}{p_{\text{then}}}$$</div>
<dl>
<dt>$\class{hue-b}{p_{\text{then}}},\ \class{hue-a}{p_{\text{now}}}$</dt><dd>one still point, seen from the car then and now</dd>
<dt>$T$</dt><dd>where the car was, and which way it pointed</dd>
</dl>
</div>

For memory, each cell $x$ of a map keeps a hidden state. New features are placed where they belong on the road, and only the cells the car can see are written.

<div class="eq">
<p>Spatial memory</p>
<div>$$h_t(\class{hue-a}{x})=\begin{cases}\operatorname{RNN}\big(h_{t-1}(\class{hue-a}{x}),\;\class{hue-b}{z_t}(T_t^{-1}\class{hue-a}{x})\big) &amp; \text{if }\class{hue-a}{x}\text{ is visible}\\[4pt] h_{t-1}(\class{hue-a}{x}) &amp; \text{otherwise}\end{cases}$$</div>
<dl>
<dt>$\class{hue-a}{x}$</dt><dd>a cell fixed to the road</dd>
<dt>$\class{hue-b}{z_t}$</dt><dd>what the car sees now, in its own frame</dd>
<dt>$T_t$</dt><dd>where the car is and which way it points</dd>
</dl>
</div>

The second line is the important one. What the car cannot see, it does not forget.

</details>

### The data engine

A network that answers in meters needs labels in meters, for every moment, through every occlusion. Nobody can draw those on images. So Tesla built a machine for making them, and this is where the **data engine** enters.

{% include tesla/cycle.html %}

**Find.** Most driving teaches nothing new. Tesla wrote [more than 200 triggers](https://bdtechtalks.com/2021/06/28/tesla-computer-vision-autonomous-driving/){% include geometry/cite.html k="karp21" %} that save rare moments, such as two cameras that disagree or a tunnel entrance. New networks also ran in *shadow mode*, predicting silently while a person drove. Wherever the two disagreed, there was a lesson.

Some things are too rare even to disagree about, such as a tire lying in the road. For those, [a patent by Andrej Karpathy](https://patents.google.com/patent/US12792972B2/en){% include geometry/cite.html k="ptrig" %}, first filed in 2018, adds a tiny classifier that listens to the middle of the network already running in the car. It can learn from as few as a hundred examples, because the hard part of seeing is already done. The fleet then sends back more of the same.

Shadow mode has a limit, though. It cannot show what would have happened next if the silent driver had been in charge.

**Label.** A network in the car knows only the past. A computer on the ground has the whole clip, and it can look ahead.

{% include geometry/motion.html id="hindsight" h="240" title="Why label after the fact?" alt="Two copies of a road. A car brakes while hidden behind a parked truck. The estimate made in the car drifts and widens. The estimate made later, using the whole clip, stays on the car." note="A real calculation with a standard filter and smoother on a simulated car. The shaded ellipse is the uncertainty." %}

Large networks, too slow for a car, estimate depth, motion, and surfaces, and geometry joins them into one scene.

**Train.** To drive without radar, which Tesla began to remove that year, it made more than 10 billion labels from 2.5 million clips. A clip holds video, motion, and position together. Networks of that time had also learned from 300 million simulated images.

**One full turn.** A truck [throws snow over the car](https://www.youtube.com/watch?v=j0z4FweCy4M){% include geometry/cite.html k="ai21" %}, and for a moment the car in front is hidden. A person knows it is still there. The early network forgot it. So Tesla asked the fleet for similar moments, and machines labeled ten thousand clips in a week instead of months. After retraining, the network held on. Tesla did the same for about 200 conditions.

Combine evidence before you decide, not after.
{: .takeaway}

## 2022: Solid matter, sentences, and search

BEV is a flat map, and the world is not flat. [FSD Beta v10.69](https://www.notateslaapp.com/software-updates/version/2022.20.10/release-notes){% include geometry/cite.html k="v1069" %} and v11 asked three better questions, explained at [AI Day 2022](https://www.youtube.com/watch?v=ODSJsviD_SU&t=3480s){% include geometry/cite.html k="ai22" %}.

### What is solid, and where is it going?

**3D occupancy** is BEV with height. The space around the car is cut into small volumes, and each one answers two questions. Is it filled? If so, how fast is it moving? The second answer is called **occupancy flow**.

{% include geometry/motion.html id="lift" h="254" title="What does height add?" alt="A bridge crosses a road. On a flat map its cells look like a wall and the car stops. In a volume the space below is free and the car passes. A moving car carries an arrow for its velocity." note="A schematic scene. A flat network can learn to handle bridges as a special case. A volume does not need the special case." %}

It needs no names. A mattress, a fallen ladder, and a trailer that bends in the middle have to be avoided whatever they are called. And small volumes bend where a box cannot.

There is also a third answer: *unknown*. The space behind a truck is not empty. It is unseen. Tesla's planner put [ghost objects](https://www.youtube.com/watch?v=ODSJsviD_SU&t=3480s){% include geometry/cite.html k="ai22" %} there, imagined cars and people who might step out, and drove with them in mind.

{% include geometry/motion.html id="occupancy" h="290" title="Can a box describe a turning bus?" alt="Two copies of a road. A bus bends as it turns. Drawn as one box, its corner blocks the next lane and a car stops. Drawn as filled cells, the lane stays free and the car passes." note="A geometric simulation seen from above. The bus follows an example Tesla showed in 2022." %}

{% include tesla/occupancy.html %}

The input is the sensor's raw 12-bit light counts, not a finished photograph. A photo is processed to please people, and in deep shadow that processing can throw away exactly what a driver needs.

### How do the lanes connect?

A map of an intersection is not a picture. It is a set of connections, and connections have grammar. So Tesla taught a network to write them, one word at a time, as a language model does.

{% include geometry/motion.html id="lanes" h="270" title="How do you write an intersection?" alt="Lanes are drawn on an intersection one piece at a time while the matching words appear below: start, continue, fork." note="A simplified version of the scheme shown at AI Day 2022. Numbers mark the points, so a fork can refer back to one." %}

{% include tesla/lanes.html %}

This matters most when the view is unclear. Asked to color in lanes that might be two or three, an image network gives something like two and a half. A sentence has to commit. By adding coarse map data, such as lane counts, Tesla cut errors in how lanes connect by a reported 44%.

### Which future is best?

With twenty road users nearby, the possible futures outrun any computer. The planner grew a tree of them and used small networks to decide which branches deserved attention. [A parking example from 2021](https://www.youtube.com/watch?v=j0z4FweCy4M){% include geometry/cite.html k="ai21" %} shows what that is worth. Searching straight toward the goal took 400,000 steps. Following the route took 22,000. With a network to guide it, the search took 288.

{% include tesla/planner.html %}

**How it learned.** Occupancy took 1.4 billion frames, labeled entirely by machines. Lanes needed many cars through the same place. [A patent first filed in September 2022](https://patents.google.com/patent/US20260105765A1/en){% include geometry/cite.html k="ptrip" %} gives the steps. [Recover each car's path]({{ '/research/visual-odometry/' | relative_url }}) from its cameras and motion sensors. Line up the trips, roughly at first, then all together. Let a person check the result. From then on, any new car that drives through can find its place in the model, and its video arrives already labeled. By Tesla's count, 12 hours on a cluster replaced 5 million hours of drawing by hand. The planner's networks learned from human driving, from moments when drivers took over, and from a slow, exact solver. The data engine closed the gaps. When the network misjudged cars parked at a turn, engineers corrected 13,900 similar clips and retrained. The architecture did not change.

**In the car.** About 1 billion parameters now ran across both chips. Occupancy and lanes took about 10 milliseconds each, and a new plan came every 50. In 2023, [version 11](https://www.notateslaapp.com/software-updates/version/2022.45.11/release-notes){% include geometry/cite.html k="v11" %} carried all of this onto the highway, in place of a separate system more than four years old. One system now drove on every road. It was still a chain of modules.

<details class="deep" markdown="1">
<summary>Occupancy, flow, and lanes in equations</summary>

Four doublings turn a coarse grid into a fine one. A small network can then be asked about any point between the cells.

<div class="eq">
<p>Occupancy at any point</p>
<div>$$\big(\class{hue-a}{o},\;\class{hue-b}{s}\big)(\mathbf x)\;=\;\operatorname{MLP}\big(F[\mathbf x],\;\mathbf x\big),\qquad \class{hue-a}{o}\in[0,1]$$</div>
<dl>
<dt>$F[\mathbf x]$</dt><dd>features of the cell that contains the point</dd>
<dt>$\class{hue-a}{o}$</dt><dd>probability that the point is solid</dd>
<dt>$\class{hue-b}{s}$</dt><dd>what kind of thing it is</dd>
</dl>
</div>

Flow says where the matter will be a moment later.

<div class="eq">
<p>Occupancy flow</p>
<div>$$\class{hue-a}{o}_{t+\Delta t}\big(\mathbf x+\class{hue-b}{\mathbf v}(\mathbf x)\,\Delta t\big)\;\approx\;\class{hue-a}{o}_t(\mathbf x)$$</div>
<dl>
<dt>$\class{hue-b}{\mathbf v(\mathbf x)}$</dt><dd>velocity of whatever fills the point, in meters per second</dd>
<dt>$\Delta t$</dt><dd>a short step into the future</dd>
</dl>
</div>

The lane decoder writes one word at a time, and each word depends on all the words before it.

<div class="eq">
<p>The language of lanes</p>
<div>$$\begin{gathered}p(\class{hue-a}{w_{1:n}}\mid F)\;=\;\prod_{i=1}^{n}p\big(\class{hue-a}{w_i}\mid \class{hue-a}{w_{&lt;i}},\,F\big)\\[10pt] \class{hue-a}{w_i}\;=\;\big(\underbrace{\text{coarse},\ \text{fine}}_{\text{where}},\ \underbrace{\text{type}}_{\text{start, continue, fork}},\ \underbrace{\text{link},\ \text{curve}}_{\text{how it connects}}\big)\end{gathered}$$</div>
<dl>
<dt>$\class{hue-a}{w_i}$</dt><dd>one word: a point on a lane</dd>
<dt>$F$</dt><dd>the world tensor the decoder looks at</dd>
</dl>
</div>

</details>

The right question makes a hard problem smaller.
{: .takeaway}

## 2024: One network

By now perception was learned and planning was half learned. But between them stood a narrow door. Perception passed along boxes and lanes, and the planner never saw the rest.

Suppose there is a deep puddle ahead and an empty oncoming lane beside it. Should the car cross the line? The answer is in the image, in the shine of the water. A list of boxes does not contain it.

{% include tesla/v12.html %}

[Version 12](https://electrek.co/2024/01/22/tesla-releases-fsd-v12-last-hope-self-driving/){% include geometry/cite.html k="v12" %} removed the door. Its release notes describe one network for city streets, in place of more than 300,000 lines of code. In principle, an error in steering could now correct the eyes.

<div class="eq">
<p>Blame, traced back to the first layer</p>
<div>$$\frac{\partial\mathcal L}{\partial \class{hue-a}{\theta_{\text{eyes}}}}\;=\;\underbrace{\frac{\partial\mathcal L}{\partial a}}_{\text{bad action}}\cdot\underbrace{\frac{\partial a}{\partial \class{hue-b}{z}}}_{\text{which feature misled it?}}\cdot\underbrace{\frac{\partial \class{hue-b}{z}}{\partial \class{hue-a}{\theta_{\text{eyes}}}}}_{\text{how to see it better}}$$</div>
<dl>
<dt>$\mathcal L$</dt><dd>how far the action was from a good one</dd>
<dt>$a$</dt><dd>the action: steering and acceleration</dd>
<dt>$\class{hue-b}{z}$</dt><dd>features passed from the eyes to the driver</dd>
</dl>
</div>

With hand-written code in the middle, this chain breaks at the second term.

One network still has to forget most of what it sees. What changed is who decides. Before, an engineer chose what to keep. Now the driving does.

What happened to BEV and occupancy? As Tesla describes it, they became optional. The network keeps its own inner picture, and people can still ask it to show occupancy, objects, and lanes.

{% include tesla/worlds.html %}

Tesla now calls this a **foundation model** for robotics: one large network, trained broadly, that serves many tasks. The same approach [is meant to run its Optimus robot](https://mp.ofweek.com/ai/a356714133687){% include geometry/cite.html k="cvpr26" %}.

**How it learned.** By imitation. The label was no longer *what is there* but *what did a good driver do*. [Labelers, many of them in Buffalo](https://www.cnbc.com/2023/09/09/ai-for-cars-walter-isaacson-biography-of-elon-musk-excerpt.html){% include geometry/cite.html k="isaac" %}, graded videos of customers driving and kept what a five-star Uber driver would do. By that account, the network worked poorly until it had seen at least a million clips, and by early 2023 it had analyzed ten million.

Copying has a catch. Good drivers do not all do the same thing.

{% include geometry/motion.html id="average" h="264" title="Why not copy the average driver?" alt="Forty example drives pass a crate, some on the left and some on the right. A car that learned their average drives into the crate. A car that learned the odds of each side picks one and passes." note="A real calculation on forty made-up drives: a least-squares fit above, a two-part probability fit below. Tesla has not said how its network represents choices." %}

<div class="eq">
<p>What copying by distance really learns</p>
<div>$$\arg\min_{\class{hue-a}{a}}\;\mathbb E\,\big\|\class{hue-a}{a}-\class{hue-b}{a^{\star}}\big\|^{2}\;=\;\underbrace{\mathbb E\big[\class{hue-b}{a^{\star}}\big]}_{\text{the average}}$$</div>
<dl>
<dt>$\class{hue-b}{a^{\star}}$</dt><dd>what good drivers did in this situation</dd>
<dt>$\class{hue-a}{a}$</dt><dd>the single answer the network gives</dd>
</dl>
</div>

The lanes of 2022 had the same problem, and the same way out: give odds, then commit.

### Version 13: better eyes, and a new chip

[Version 13](https://www.notateslaapp.com/software-updates/version/2024.39.10/release-notes){% include geometry/cite.html k="v13" %}, late the same year, was the first designed around the newer cars' cameras and computer. [Tesla's own list](https://www.sec.gov/Archives/edgar/data/1318605/000162828025002993/exhibit991.htm){% include geometry/cite.html k="q424" %} of what made it better is worth reading closely: 4.2 times the data, sharper video, half the delay from light to action, a new controller, and a cluster of about 50,000 GPUs to train it. Only part of a better driver is a better network.

{% include tesla/v13.html %}

These cars see differently. A current Model Y has [eight outside cameras](https://www.tesla.com/ownersmanual/modely/en_us/GUID-682FF4A7-D083-4C95-925A-5EE3752F4865.html){% include geometry/cite.html k="manual" %}, with up to about 5 megapixels each, where older ones had 1.2.

{% include tesla/sensors.html %}

Pixels are reach. Spread them over an angle, and count how many land on a person.

<div class="eq">
<p>How many pixels does a person get?</p>
<div>$$n\;\approx\;\underbrace{\frac{\class{hue-a}{N}}{\class{hue-a}{\Phi}}}_{\text{pixels per degree}}\times\underbrace{\frac{180}{\pi}\,\frac{\class{hue-b}{H}}{\class{hue-b}{Z}}}_{\text{degrees the person fills}}$$</div>
<dl>
<dt>$\class{hue-a}{N,\ \Phi}$</dt><dd>pixels across the image, and its field of view in degrees</dd>
<dt>$\class{hue-b}{H,\ Z}$</dt><dd>height of the person, and distance</dd>
</dl>
</div>

For someone 1.7 m tall at 150 m, Hardware 3's main camera gives 17 pixels. A 2,896-pixel camera, the reported width on newer cars, would give 38 with the same view. That is the difference between a smudge and a shape. Around the cameras, motion sensors and wheels report how the car moves, and microphones listen for sirens. [Radar and ultrasonic sensors](https://en.wikipedia.org/wiki/Tesla_Autopilot_hardware){% include geometry/cite.html k="wiki" %} are gone from FSD.

Raw light is also awkward to swallow. It arrives as numbers of 12 bits or more, while efficient multipliers take 8. [A patent first filed in July 2024](https://patents.google.com/patent/US20260019717A1/en){% include geometry/cite.html k="praw" %} splits each number into a high byte and a low byte. The network's own multipliers pull the halves apart, so nothing has to be rounded away, and much of the usual photo processing can be skipped. Whether version 13 works this way is not public.

**Parking made centimeters matter.** Version 13 could pull out of a spot, reverse, and park at the end. A road forgives cells 33 cm wide, the default in Tesla's patent. A garage does not. So [the patent, first filed in March 2024](https://patents.google.com/patent/US20250285372A1/en){% include geometry/cite.html k="psdf" %}, asks each cell for a number instead of a yes or no.

<div class="eq">
<p>Distance, with a sign</p>
<div>$$s(\mathbf x)=\begin{cases}+\,\text{distance to surface} &amp; \class{hue-a}{\text{outside}}\\[4pt] -\,\text{distance to surface} &amp; \class{hue-b}{\text{inside}}\end{cases}$$</div>
</div>

The surface is where $s=0$, and that line can run anywhere between the cell centers.

{% include geometry/motion.html id="clearance" h="252" title="How close is close enough?" alt="Two copies of a car creeping toward a round pillar. With filled cells it stops about 55 centimeters away while believing it is at 30. With signed distances it stops close to 30." note="A real calculation with 33 cm cells. The first car's error can be anything from 0 to 33 cm, depending on where the pillar falls in its cell. The second starts from exact distances, which a network would only estimate." %}

The computer changed too. AI4 has [three accelerators on each chip](https://electrek.co/2023/02/15/tesla-self-driving-hw4-computer-leaks-teardown/){% include geometry/cite.html k="tear" %} instead of two, and much faster memory.

{% include tesla/board.html %}

| What one network gains | What it gives up |
| --- | --- |
| The driving decides what is worth keeping | A clear place to look when something goes wrong |
| It improves by adding examples | Rules that can be checked one at a time |
| It learns habits nobody wrote down | A guarantee that a rule will hold |

Code fails where you can read it. A network fails where you must measure it.
{: .takeaway}

## 2025: A world to practice in

A network that only copies good drivers has a hidden weakness. It has never seen how to recover.

{% include geometry/motion.html id="compound" h="250" title="Why is copying not enough?" alt="Two cars receive the same small pushes. One drifts further each time and leaves the road. The other steers back to the center." note="An illustrative simulation, not data from any vehicle. Arrows mark the pushes, such as gusts of wind." %}

The cure is practice, and nobody can practice crashes on a real road. So Tesla trained a second network to imagine one. This is the **world model**. Given what the cameras saw and what the car did, it produces what every camera would see next. Its label is free, because the recording already shows what came next. The key words are *what the car did*. Change the action, and the future must change with it. This is the question shadow mode could not answer.

{% include tesla/v14.html %}

Tesla first spoke of such a model [in 2023](https://www.youtube.com/watch?v=6x-Xb_uT7ts){% include geometry/cite.html k="cvpr23" %}. By late 2025, a person could drive inside it for more than six minutes, with eight cameras generated at 24 frames a second. It can replay a real mistake, make another car cut in that never did, or let the network act, fail, and learn.

### Reinforcement learning

Copying asks, "What would a person do here?" Reinforcement learning asks, "What happened after I did it?" Try many actions, score the results, and make the better ones more likely.

{% include geometry/motion.html id="practice" h="222" title="How does reward shape a habit?" alt="A car tries many paths around a stopped truck in eight rounds. Failed paths are orange, safe ones green. Bars show the share of safe tries rising." note="A toy example with my own reward: avoid the truck, stay on the road, move no more than needed. Tesla has not published its rewards." %}

[Version 14.3](https://electrek.co/2026/04/07/tesla-fsd-14-3-rolling-out-mlir-lattner/){% include geometry/cite.html k="v143" %} upgraded this stage, drew hard cases from the fleet, such as unusual traffic lights, and added rewards for protecting small animals early.

There is a trap. A network trained inside a dream will learn the flaws of the dream. The simulator must be hard in the same ways the world is hard. And a reward is only a wish. The network will find any shortcut the score allows, so safety cannot rest on the score alone.

### What version 14 takes in

[Ashok Elluswamy](https://x.com/aelluswamy/status/1981644831790379245){% include geometry/cite.html k="iccv" %}, who leads the work, gave a sense of the scale.

<div class="eq">
<p>Half a minute of driving, counted</p>
<div>$$\underbrace{7}_{\text{cameras}}\times\underbrace{36\ \tfrac{1}{\text s}}_{\text{frames}}\times\underbrace{30\ \text s}_{\text{history}}\times\underbrace{\frac{5\,000\,000}{5\times5}}_{\text{patches per frame}}\;\approx\;\class{hue-a}{1.5\ \text{billion}}\;\longrightarrow\;\class{hue-b}{2}$$</div>
</div>

With the route, motion, and sound added, he puts the total near 2 billion. The network must find the few that truly caused the right action. The fleet drives the equivalent of 500 years a day, and the data engine keeps only the moments worth learning from.

- **The route moved inside.** [Version 14](https://www.notateslaapp.com/software-updates/version/2025.32.8.5/release-notes){% include geometry/cite.html k="v14" %} can plan around a blocked road as it sees it.
- **It can reason in words.** In a 2026 talk, a car facing a closed road asks itself whether it can go straight, sees the detour sign, and turns left.
- **It can show its geometry.** Tesla has shown a form of [Gaussian splatting](https://arxiv.org/abs/2308.04079){% include geometry/cite.html k="gs" %} that rebuilds the scene as soft 3D blobs in about 220 milliseconds. Seen from a new angle, any mistake in depth becomes visible.
- **It can teach a smaller network.** This is [distillation](https://arxiv.org/abs/1503.02531){% include geometry/cite.html k="kd" %}, and it is how older cars received [v14 Lite](https://x.com/aelluswamy/status/2071487485172134131){% include geometry/cite.html k="lite" %}.

**In the car.** With version 14.3, a rewritten compiler cut the network's computing time [by up to 20%](https://assets-ir.tesla.com/tesla-contents/IR/TSLA-Q1-2026-Update.pdf){% include geometry/cite.html k="q126" %}. That is not a car that reacts 20% faster. Light must also be read out, and a command must become motion. If the network were half of the total delay, the total would fall by 10%. Frame rate hides this too. It says how often the car looks, not how old the picture is when it acts. At 30 m/s, every tenth of a second costs 3 meters.

<details class="deep" markdown="1">
<summary>Copying, practicing, splatting, and distilling in equations</summary>

Let a copying network make a mistake with probability $\varepsilon$ at each of $T$ steps. [Ross and Bagnell](http://proceedings.mlr.press/v9/ross10a.html){% include geometry/cite.html k="ross" %} showed how its extra cost can grow.

<div class="eq">
<p>The price of only copying</p>
<div>$$J(\class{hue-b}{\hat\pi})-J(\class{hue-a}{\pi^{\star}})\;=\;O\big(\varepsilon\,T^{2}\big)$$</div>
<dl>
<dt>$\class{hue-a}{\pi^{\star}},\ \class{hue-b}{\hat\pi}$</dt><dd>the expert, and the network that copies it</dd>
<dt>$J$</dt><dd>total cost over the whole drive</dd>
</dl>
</div>

If the network also trains on the situations it gets itself into, as in [DAgger](https://arxiv.org/abs/1011.0686){% include geometry/cite.html k="dagger" %}, the cost grows closer to $O(\varepsilon T)$ when mistakes can be recovered. A world model supplies those situations without a road.

<div class="eq">
<p>Practice inside the model</p>
<div>$$\max_{\class{hue-a}{\pi}}\;\;\mathbb E_{\,\class{hue-a}{\pi},\;\class{hue-b}{p_\theta}}\left[\,\sum_{t=0}^{H}\gamma^{t}\,r(o_t,a_t)\right]$$</div>
<dl>
<dt>$\class{hue-a}{\pi}$</dt><dd>the driver being trained</dd>
<dt>$\class{hue-b}{p_\theta}$</dt><dd>the world model that answers it</dd>
<dt>$r$</dt><dd>reward for progress, comfort, and no collisions</dd>
<dt>$\gamma,\ H$</dt><dd>how much, and how far ahead, the future counts</dd>
</dl>
</div>

The simplest way to climb toward that goal is the policy gradient.

<div class="eq">
<p>Make good actions more likely</p>
<div>$$\nabla_\theta J=\mathbb E\left[\;\sum_{t}\,\underbrace{\nabla_\theta\log\pi_\theta(\class{hue-a}{a_t}\mid o_t)}_{\text{do this more often}}\;\cdot\underbrace{\class{hue-b}{\hat A_t}}_{\text{was it better than expected?}}\right]$$</div>
<dl>
<dt>$o_t,\ \class{hue-a}{a_t}$</dt><dd>what the car saw, and what it did</dd>
<dt>$\class{hue-b}{\hat A_t}$</dt><dd>reward that followed, minus the reward that was expected</dd>
</dl>
</div>

In a splatted scene, a pixel adds up the blobs along its ray, and each one hides part of what lies behind.

<div class="eq">
<p>The color of one pixel</p>
<div>$$C=\sum_{i}\class{hue-b}{c_i}\,\class{hue-a}{\alpha_i}\prod_{j&lt;i}\big(1-\class{hue-a}{\alpha_j}\big)$$</div>
<dl>
<dt>$\class{hue-b}{c_i}$</dt><dd>color of the i-th blob along the ray, nearest first</dd>
<dt>$\class{hue-a}{\alpha_i}$</dt><dd>how much light it blocks at this pixel</dd>
</dl>
</div>

Distillation asks the small network to match the large one's choices.

<div class="eq">
<p>A large network teaches a small one</p>
<div>$$\min_{\class{hue-b}{\phi}}\;\mathbb E_{o}\Big[\,\operatorname{KL}\big(\class{hue-a}{\pi_{\text{large}}}(\cdot\mid o)\;\big\|\;\class{hue-b}{\pi_{\phi}}(\cdot\mid o)\big)\Big]$$</div>
<dl>
<dt>$\class{hue-a}{\pi_{\text{large}}}$</dt><dd>the driver on the newer computer</dd>
<dt>$\class{hue-b}{\pi_\phi}$</dt><dd>the smaller driver that learns to act like it</dd>
</dl>
</div>

These are textbook forms. Tesla has not published its own.

</details>

Watching teaches you the road. Practice teaches you the way back.
{: .takeaway}

## 2026: Shared eyes

Version 15 began reaching customers in November 2026, and [v15.2](https://www.notateslaapp.com/software-updates/version/2026.44.25.15/release-notes){% include geometry/cite.html k="v152" %} a first few cars in the last week of December. Elon Musk [described its shape](https://en.kocpc.com.tw/archives/28114){% include geometry/cite.html k="uve" %} in unusual detail.

{% include tesla/v15.html %}

| Part | Takes in | Gives out | Size and pace |
| --- | --- | --- | --- |
| Vision encoder | Video from all cameras | Features | 18 times a second, size not published |
| Driving model | Recent features, route, own motion | Steering and acceleration | About 3 billion parameters |
| Display model | The same features, its last picture with added noise | 8 frames at screen resolution | About 1 billion parameters, 36 frames a second |

This is the foundation model idea taken further. One vision encoder serves customer cars, robotaxis, and the Optimus robot.

**How it learned.** The encoder was trained on millions of internet videos, in the hope that it will recognize things no Tesla has met. Navigation learned from the routes that drivers in the fleet prefer, and parking from your own history. By the third quarter of 2026, Tesla listed more than [225 megawatts](https://assets-ir.tesla.com/tesla-contents/IR/TSLA-Q3-2026-Update.pdf){% include geometry/cite.html k="mw" %} of training computers in its two main clusters, and planned 400 in all by the end of the year.

### Reality View: a picture made from noise

The screen no longer draws icons from a list. A network paints the scene from above the car. It is a small relative of the world model, and it rests on [diffusion](https://arxiv.org/abs/2006.11239){% include geometry/cite.html k="ddpm" %}. Destroying a picture with noise is easy. So show a network the damage, and teach it to undo a little at a time.

{% include geometry/motion.html id="denoise" h="226" title="How does noise become a picture?" alt="Three panels start from the same random dots. Many small steps form a car. One careless jump collapses to a point. One mean-flow jump forms the car at once." note="A real calculation on a toy picture made of dots. The third panel uses the exact end point, which a trained network would only approximate." %}

Small steps are accurate but slow, because the whole network runs at every step. [Mean flow](https://arxiv.org/abs/2505.13447){% include geometry/cite.html k="mf" %} learns the average direction of the journey, so it can arrive in one jump. Musk says the display uses a conditional form of it. It starts from the last picture with noise added, is guided by what the cameras just saw, and runs on half of one accelerator.

A beautiful display is not proof of understanding. The screen and the steering share the same eyes, but they are different minds.

<details class="deep" markdown="1">
<summary>Diffusion and mean flow in equations</summary>

Mix a picture with noise, and train the network to point from one to the other.

<div class="eq">
<p>Learning to remove noise</p>
<div>$$z_t=(1-t)\,\class{hue-a}{x}+t\,\class{hue-b}{\epsilon},\qquad \min_\theta\;\mathbb E\,\Big\|\,v_\theta(z_t,t\mid c)-\big(\class{hue-b}{\epsilon}-\class{hue-a}{x}\big)\Big\|^{2}$$</div>
<dl>
<dt>$\class{hue-a}{x}$</dt><dd>a real picture</dd>
<dt>$\class{hue-b}{\epsilon}$</dt><dd>pure noise</dd>
<dt>$z_t$</dt><dd>a mixture of the two, from clean at 0 to noise at 1</dd>
<dt>$v_\theta$</dt><dd>the direction from picture to noise, as the network guesses it</dd>
<dt>$c$</dt><dd>the condition: what the cameras saw, or what the car did</dd>
</dl>
</div>

Following $v$ backward in small steps leads from noise to a picture. Mean flow learns the average of $v$ over the whole path.

<div class="eq">
<p>Mean flow</p>
<div>$$u(z_t,r,t)=\frac{1}{t-r}\int_{r}^{t}\class{hue-b}{v(z_\tau,\tau)}\,d\tau\qquad\Longrightarrow\qquad \class{hue-a}{x}\;=\;z_1-u_\theta(z_1,\,0,\,1\mid c)$$</div>
<dl>
<dt>$\class{hue-b}{v}$</dt><dd>the small correction at each instant</dd>
<dt>$u$</dt><dd>its average between two moments</dd>
<dt>$z_1,\ \class{hue-a}{x}$</dt><dd>the noisy start, and the finished picture</dd>
<dt>$c$</dt><dd>the camera features that guide it</dd>
</dl>
</div>

How many steps Tesla uses in the car is not public.

</details>

### In the car: the wall is memory

The features refresh every 56 milliseconds. At 30 m/s, the car moves 1.7 meters between two looks. And at every look, the network must read its own weights again.

<div class="eq">
<p>The cost of reading a network</p>
<div>$$\underbrace{\class{hue-a}{3\ \text{GB}}}_{\text{weights}}\;\times\;\underbrace{\class{hue-b}{18\ \text{s}^{-1}}}_{\text{looks per second}}\;=\;54\ \text{GB/s}$$</div>
</div>

One Hardware 3 chip can move about [68 GB/s](https://en.wikichip.org/wiki/FSD_Chip){% include geometry/cite.html k="wchip" %}. These weights alone would take four fifths of that, before a single image arrives. AI4 is estimated at [384 GB/s](https://electrek.co/2025/11/25/tesla-ai4-vs-nvidia-thor-reality-self-driving-computers/){% include geometry/cite.html k="thor" %}. This is my rough count, but it suggests one reason why older cars did not receive v15.

Attention has a memory problem of its own. Let 100,000 tokens each score all the others, and the table holds 10 billion scores. At one byte each, that is 10 GB. [A patent first filed in March 2025](https://patents.google.com/patent/US20260299946A1/en){% include geometry/cite.html k="pattn" %} never builds the table. It computes one small tile at a time, keeps the sum, and throws the tile away. It also returns to the old worry about rounding.

<div class="eq">
<p>Attention with small numbers</p>
<div>$$\class{hue-a}{q_i}^{\top}\class{hue-b}{k_j}\;\approx\;\underbrace{\class{hue-a}{s_i}\,\class{hue-b}{s_j}}_{\text{precise}}\;\underbrace{\big(\class{hue-a}{\hat q_i}^{\top}\class{hue-b}{\hat k_j}\big)}_{\text{8-bit, cheap}}$$</div>
<dl>
<dt>$\class{hue-a}{\hat q_i},\ \class{hue-b}{\hat k_j}$</dt><dd>query and key, rounded to whole numbers</dd>
<dt>$\class{hue-a}{s_i},\ \class{hue-b}{s_j}$</dt><dd>a scale chosen for each token as it arrives</dd>
</dl>
</div>

Billions of multiplications stay cheap. Only the scales, and the final softmax where near ties are settled, keep more digits.

Even AI4 is [nearly full](https://electrek.co/2026/11/23/tesla-fsd-v15-ai4-last-shot-compute-limit/){% include geometry/cite.html k="ai4" %}. The second chip, meant to take over if the first fails, now also paints the display.

How would it take over? [A patent application published on December 24, 2026](https://patents.google.com/patent/US20260413743A1/en){% include geometry/cite.html k="pfail" %} describes one way. Each computer keeps reporting its own health, and a small circuit picks which one drives. If the one now driving fails as well, a simple program follows a path to a safe stop that was worked out in advance. If there is no usable path, it runs a fixed maneuver. The cleverest part of the car is not the part that has to work last.

Whether cars on the road do this is not public. Tesla has not explained how much of the driving one chip can carry alone. Nor has it explained how a driving model of 3 billion parameters fits its earlier talk of [10 billion](https://www.notateslaapp.com/news/4679/tesla-ai-chief-talks-about-whats-coming-in-fsd-v15){% include geometry/cite.html k="p10" %}.

A chip is not as fast as it can multiply. It is as fast as it can remember.
{: .takeaway}

## What comes next

**Maps that learn.** A camera cannot see around a corner. A map can. After years of arguing against detailed maps, Tesla said in October 2026 that it is [building its own](https://electrek.co/2026/10/22/tesla-building-own-maps-fsd-after-mocking-maps/){% include geometry/cite.html k="map" %}, learned from the fleet. The clean way to use one is as a prior, with the cameras as evidence.

<div class="eq">
<p>What to believe about the road</p>
<div>$$\underbrace{p(\text{road}\mid \class{hue-b}{\text{images}},\,\class{hue-a}{\text{map}})}_{\text{belief}}\;\propto\;\underbrace{p(\class{hue-b}{\text{images}}\mid\text{road})}_{\text{what the cameras say}}\;\underbrace{p(\text{road}\mid \class{hue-a}{\text{map}})}_{\text{what to expect}}$$</div>
</div>

When the view is clear, the first term decides. When a truck hides the sign, the second one carries you through.

**New chips, for robots first.** Musk says the next chip, AI5, goes to the Optimus robot, and that cars will stay on AI4.

| Computer | In cars | Compute | Memory |
| --- | --- | --- | --- |
| Hardware 3 | 2019 | 144 trillion operations per second | 68 GB/s per chip |
| AI4 | 2023 | Not published. Estimates run from 100 to 500 trillion | 16 GB per chip, 384 GB/s by one estimate |
| AI4.5 | Planned | A small gain | 24 GB per chip |
| AI5 | Not planned for cars | [About 8 times AI4](https://www.notateslaapp.com/news/3115/musk-calls-teslas-ai5-chip-a-monster-reveals-specs-for-next-gen-fsd-hardware){% include geometry/cite.html k="ai5m" %}, by Musk's account | 96 GB, about 5 times the bandwidth |
| AI6 | Not announced | – | 144 GB |

AI5 [finished its design](https://electrek.co/2026/04/15/tesla-ai5-chip-taped-out-musk-ai6-dojo3/){% include geometry/cite.html k="ai5" %} in April 2026, with volume production expected in 2027.

**Cars without a driver.** On its [October 2026 earnings call](https://stockanalysis.com/stocks/tsla/transcripts/712902-q3-2026/){% include geometry/cite.html k="q3" %}, Tesla suggested that the first customer cars could join its robotaxi fleet around the second quarter of 2027. Its dates have often slipped.

## What is still open

**Is it safe enough?** The version sold to customers is called FSD (Supervised), and the driver remains responsible. Tesla also runs driverless robotaxis in several cities. For v15 it claims 25 times fewer critical interventions, without saying compared with what. How much proof would be enough? Suppose nothing goes wrong for $N$ miles.

<div class="eq">
<p>What silence proves</p>
<div>$$(1-\class{hue-b}{p})^{\class{hue-a}{N}}=0.05\quad\Longrightarrow\quad \class{hue-a}{N}\;\approx\;\frac{3}{\class{hue-b}{p}}$$</div>
<dl>
<dt>$\class{hue-b}{p}$</dt><dd>the rate to beat, here the rate of deaths on US roads</dd>
<dt>$\class{hue-a}{N}$</dt><dd>miles without a single one, for 95% confidence</dd>
</dl>
</div>

In 2016 [RAND did this calculation](https://www.rand.org/pubs/research_reports/RR1478.html){% include geometry/cite.html k="rand" %} for US roads, where 1.09 people died per 100 million miles. A car would need about 275 million miles without a death to show that it is no worse. The formula assumes that every mile is alike, and no two are. Every new version raises the question again.

**Are cameras enough?** Tesla removed radar in 2021. Most other driverless programs kept radar and lidar, which measure distance directly and fail for different reasons than a camera does. In March 2026 the US safety agency NHTSA upgraded [an investigation](https://static.nhtsa.gov/odi/inv/2026/INOA-EA26002-10023.pdf){% include geometry/cite.html k="ea" %} into nine crashes in poor visibility, one of them fatal. In those it reviewed, it wrote, the system did not detect that its view was impaired, or did not warn the driver until immediately before the crash. The case was still open in the sources I found. Snow that hid a car was a lesson of the first data engine. Poor visibility is still the hard one.

A sensor can be blind. A system must never be blind to its blindness.
{: .takeaway}

## What to remember

1. **2019, share the body.** Many tasks, one set of features.
2. **2021, share the space.** BEV puts all cameras on one map. The data engine keeps improving it.
3. **2022, ask better questions.** Is it solid, and where is it going? How do the lanes connect? Which future is best?
4. **2024, remove the doors.** One foundation model, from pixels to controls.
5. **2025, practice.** A world model lets the network make its mistakes in private.
6. **2026, share the eyes.** One way of seeing, for every machine.

The driver was rebuilt in six steps. The school kept one habit: find a mistake, make a lesson, test, release.

Every step replaced a rule that someone wrote with a judgment that something learned. The gain is a car that handles what nobody foresaw. The price is that nobody can read why.

<details class="deep" markdown="1">
<summary>Watch the original talks</summary>

| Talk | Section | Start |
| --- | --- | --- |
| [AI Day 2021](https://www.youtube.com/watch?v=j0z4FweCy4M&t=3130s) | HydraNet | 52:10 |
| [AI Day 2021](https://www.youtube.com/watch?v=j0z4FweCy4M&t=3660s) | Vector space and attention | 1:01:00 |
| [AI Day 2021](https://www.youtube.com/watch?v=j0z4FweCy4M&t=3885s) | Memory and video | 1:04:45 |
| [CVPR 2022, Ashok Elluswamy](https://www.youtube.com/watch?v=jPCV4GKX9Dw) | Occupancy networks | – |
| [AI Day 2022](https://www.youtube.com/watch?v=ODSJsviD_SU&t=3872s) | Planning | 1:04:32 |
| [AI Day 2022](https://www.youtube.com/watch?v=ODSJsviD_SU&t=4331s) | Occupancy network | 1:12:11 |
| [AI Day 2022](https://www.youtube.com/watch?v=ODSJsviD_SU&t=5148s) | Lanes and objects | 1:25:48 |
| [AI Day 2022](https://www.youtube.com/watch?v=ODSJsviD_SU&t=6813s) | Data engine | 1:53:33 |
| [CVPR 2023, Ashok Elluswamy](https://www.youtube.com/watch?v=6x-Xb_uT7ts) | Occupancy and world models | – |

</details>

## References

{% include geometry/references.html %}
