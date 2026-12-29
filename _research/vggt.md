---
title: "VGGT: Two Ways to Recover the Same 3D Point"
excerpt: "VGGT predicts cameras, depth, and 3D points from images in a single pass. What is its answer based on, and when should you trust it?"
date: 2026-12-28 12:03:00 -0500
permalink: /research/vggt/
guide: vggt
collection: research
research_topic: geometric-computer-vision
order: 3
---

## The core problem

The [Visual Geometry Grounded Transformer (VGGT)](https://arxiv.org/html/2503.11651v1){% include geometry/cite.html k="vggt" %} predicts cameras, depth, and 3D points in a single pass. But a pixel still gives a direction, not a distance, and no computation can add what the pixels do not contain. A learned model fills the gap with what it has seen before.

<div class="core">
  <p>Given images and experience, predict geometry.</p>
  <div>$$\underbrace{p(\text{scene}\mid\text{images})}_{\text{answer}}\ \propto\ \underbrace{p(\text{images}\mid\text{scene})}_{\text{evidence}}\ \times\ \underbrace{p(\text{scene})}_{\text{experience}}$$</div>
</div>

- **Evidence** is the shift of points between views. It is physics, and it can be checked.
- **Experience** is knowing that roads are flat and signs come in standard sizes. It is usually right.
- **The risk** is that the network blends the two, and never says which one decided.

## Two signs, one picture

A small sign nearby and a large sign far away can cover exactly the same pixels.

{% include geometry/signs.html %}

You would guess the nearer one, because most signs are small. So does a network. Suppose that 70% of the signs it saw in training were one meter wide and 30% were two. Trained to minimize absolute error, it says 20 m. It is wrong three times in ten, and nothing in the image warns it. Trained on squared error, it says 26 m, **where no sign has ever stood**.

No amount of training can restore what the image never held. It can only choose which mistake to make.
{: .takeaway}

## From solving to remembering

[Structure from Motion]({{ '/research/structure-from-motion/' | relative_url }}) meets every scene as if it were the first. It is precise, but it starts from nothing each time.

A learned model pays the price once, during training, and then answers in a fraction of a second. [DUSt3R](https://arxiv.org/abs/2312.14132){% include geometry/cite.html k="dust3r" %} showed that a network could predict 3D points directly from two photos. VGGT does it for many at once. What it gives up is a guarantee. A solver checks its equations in every scene. A network satisfied them on average, in the past.

## How views talk to each other

{% include geometry/vggt-arch.html %}

VGGT cuts each image into small patches. Each patch first looks around its own image. Then it looks across all the others, as if asking, *have you seen me?* The two steps repeat 24 times. Better matches sharpen the cameras, and better cameras sharpen the matches.

{% include geometry/motion.html id="attention" h="196" title="How could attention find a match?" alt="Three grids of image tokens. A query token alternates between looking at its own view and at all views while its weights concentrate on the true matches." note="A schematic with invented weights, to show the mechanism. The orange dot is one token on a sign. Dashed squares mark the same corner in the other views. A real network has 24 pairs of layers and many heads." %}

Nobody programmed geometry into it. Yet there is a catch. A classical matcher that finds nothing stays silent. Attention **always gives an answer**.

It also has to compare everything with everything, so memory runs out quickly. Two hundred frames need 40.6 GB, about ten seconds of video.

<details class="deep" markdown="1">
<summary>The math of attention and training</summary>

**Attention.** A patch with query $q$ compares itself with every key $k_j$ and blends the values $v_j$.

$$a_j=\frac{\exp(q^Tk_j/\sqrt d)}{\sum_l\exp(q^Tk_l/\sqrt d)},\qquad y=\sum_ja_jv_j.$$

The weights always sum to one, even when nothing matches. For $N$ views of $P$ patches, attention within views costs $NP^2$, and attention across views costs $N^2P^2$.

{% include geometry/chart-cost.html %}

**Training.** The loss adds camera, depth, point, and tracking terms. For depth and points the network also predicts a confidence $c$ for each error $e$.

$$\ell=c\,|e|-\alpha\log c$$

The best confidence is $\alpha/|e|$, so the network learns to doubt itself where it is often wrong. In a kind of scene it has never seen, that doubt may not appear.

**Units.** The first camera is the origin, and the average distance to the scene is one. A predicted depth of 5 means nothing in meters until a ruler is supplied. [π³](https://arxiv.org/abs/2507.13347){% include geometry/cite.html k="pi3" %} removes the special role of the first view.

</details>

## Two answers for one point

VGGT can place a pixel in 3D **directly**, as a point, or **indirectly**, as a depth along the camera's ray. The indirect answer is better, with an ETH3D error of 0.677 against 0.709. A free point can drift anywhere. A depth has to stay on its ray.

A little physics makes a learned model better.
{: .takeaway}

But being consistent is not the same as being right. Set the baseline to 1 and the depth to 5. Then double both.

{% include geometry/lab.html %}

The error is zero both times, although one world is twice the size of the other.

## Does it really look?

In December 2026, a [clever experiment](https://arxiv.org/abs/2612.03965){% include geometry/cite.html k="picture" %} put the question directly. Researchers painted a photograph of a room onto a bent surface, so that it looked perfect from one camera. The **picture** says "room". The **shift between views** says "bent sheet". Which does the network believe?

{% include geometry/chart-cues.html %}

The classical method saw the sheet. All ten learned models mostly saw the room.

This is one preprint, and it uses a small shift between views. In everyday scenes both clues agree. But roads are full of billboards, painted trailers, and mirrors.

A convincing reconstruction does not prove that the network looked.
{: .takeaway}

## Metrics and state of the art

Three numbers tell most of the story.

- **Pose AUC at θ** is the share of camera pairs placed correctly, averaged over all error limits up to θ degrees. Higher is better.
- **AbsRel** is the average depth error as a share of distance. Lower is better.
- **Absolute trajectory error (ATE)** is the typical distance in meters between the estimated and the true path. Lower is better.

| Task | Benchmark | Metric | VGGT | Best | System |
| --- | --- | --- | ---: | ---: | --- |
| Cameras, precise | ETH3D | AUC at 3° | 18.8 | 56.3 | [VGGT-Ω](https://arxiv.org/html/2605.15195){% include geometry/cite.html k="omega" %}, 10B |
| Cameras, rough | ETH3D | AUC at 30° | 62.1 | 90.4 | VGGT-Ω, 10B |
| Cameras, unseen videos | RealEstate10K | AUC at 30° | 85.3 | 93.5 | VGGT with bundle adjustment |
| Moving scenes | Sintel | AUC at 3° | 15.0 | 40.0 | VGGT-Ω, 10B |
| Driving depth | nuScenes | AbsRel | 0.243 | 0.069 | [DVGT](https://arxiv.org/html/2512.16919){% include geometry/cite.html k="dvgt" %} |
| Long drives | KITTI Odometry | ATE | Out of memory | 20.0 m | [VGGT-Align](https://arxiv.org/html/2608.15260){% include geometry/cite.html k="align" %} |

Best results in the papers cited here, as of December 2026. Many are reported by the authors of the winning system.

At 30° the problem looks nearly solved. At 3° the best model still scores only about half.
{: .takeaway}

<details class="deep" markdown="1">
<summary>How each metric is defined and measured</summary>

{% include geometry/metrics.html from="1" to="99" %}

</details>

## Application to self-driving

A self-driving vehicle has many cameras and an endless need for dense geometry. It also tests the model in four ways.

### A drive outlasts the memory

[VGGT-Long](https://arxiv.org/abs/2507.16443){% include geometry/cite.html k="vlong" %} cuts a drive into chunks and stitches them together, and small scale errors multiply at each seam. [VGGT-Align](https://arxiv.org/html/2608.15260) uses the road as a ruler, since the camera's height above it never changes. The mean error on KITTI falls from 29 m to 20 m. On the highway drive it is still 65 m.

### The cameras already know each other

VGGT treats every image as a stranger, but a vehicle's cameras are bolted together. [DVGT](https://arxiv.org/html/2512.16919) predicts points in meters, in the vehicle's own frame, and cuts relative depth error on nuScenes from 0.243 to 0.069.

### The road is longer than the training data

On [TruckDrive](https://arxiv.org/html/2603.02413){% include geometry/cite.html k="truckdrive" %}, from my colleagues at Torc Robotics and Princeton, a related model is off by 5 m within 50 m, and by 39 m at 150 to 250 m. That is where a loaded truck must begin to brake.

### The usual scores are too kind

An AUC at 30° gives partial credit to a camera that is wrong by 15°. On the road, 1° moves an object at 100 m by half a lane.

| Common metric | A better question for driving |
| --- | --- |
| AUC at 30° | How wrong is the heading, in degrees? |
| Path error after rescaling | How wrong is the scale? |
| Average relative depth | How wrong is depth at 200 m? |
| Seconds per sequence | How late is each answer, at worst? |

## What to remember

{% include geometry/choose.html %}

SfM fails **loudly**, with holes and missing views. A learned model fails **quietly**, with a complete and beautiful surface. That is no reason to avoid it. It is a reason to pair it with something that can say no: a second view, a wheel, a lidar, or a law of physics.

Experience tells you where to look. Geometry tells you whether you were right.
{: .takeaway}

## References

{% include geometry/references.html %}
