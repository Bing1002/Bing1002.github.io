---
title: "Visual Odometry: One Camera, Two, or Many, With or Without an IMU"
excerpt: "How moving images become motion, where meters come from, and which sensors a vehicle needs. Monocular, stereo, multi-camera and inertial odometry from first principles."
date: 2026-12-28 12:02:00 -0500
permalink: /research/visual-odometry/
guide: vio
collection: research
research_topic: geometric-computer-vision
order: 2
---

## The core problem

**Visual odometry (VO)** recovers motion from images. A camera measures only angles. When it moves, each fixed point shifts in the image for two reasons.

<div class="core">
  <p>Given a moving view, recover the motion.</p>
  <div>$$\underbrace{\dot u}_{\text{image motion}}\;=\;\underbrace{\frac{1}{Z}\,A(u)\,v}_{\text{moving, fades with depth}}\;+\;\underbrace{B(u)\,\omega}_{\text{turning, ignores depth}}$$</div>
</div>

- **What physics gives.** Turning shifts every point, however far away, so rotation can be read directly.
- **What is missing.** Speed $v$ appears only divided by depth $Z$. Double both, and the image is the same.
- **What cannot be avoided.** Motion is found by adding up small steps, and small errors add up with them.

## Mountains and guardrails

Look out of a side window. The guardrail races past while the mountains stand still. Now turn your head, and everything moves together.

{% include geometry/motion.html id="flow" h="252" title="Turning or driving?" alt="A camera view with near and far points. When the camera turns, all points shift alike. When it drives forward, near points stream outward and far points barely move." note="Computed with a pinhole camera that turns by about 6° and drives 2.5 m. Each line shows the path of one fixed point across the image." %}

The world has divided the work for us. The mountains tell you how you turn. The guardrail tells you how you travel.

Far things show direction. Near things show speed.
{: .takeaway}

## Where do meters come from?

Here are two worlds.

| World | Speed | Distance to a roadside sign | Motion in the image |
| --- | ---: | ---: | ---: |
| A | 10 m/s | 25 m | 400 px/s |
| B | 20 m/s | 50 m | 400 px/s |

The videos are identical, and no algorithm will ever tell them apart. An angle has no length in it.

Meters cannot come out unless meters go in.
{: .takeaway}

Every VO system must therefore carry a ruler. They differ in where they keep it.

{% include geometry/vo-setups.html %}

- **One camera** has no ruler. It finds the shape of the path, and even its scale slowly drifts.
- **Stereo** always has one, the distance between its two eyes. The ruler is short, though. With a 0.5 m baseline, depth is good to 10% only out to about 100 m.
- **A camera rig** sees all around, so no single truck can blind it. If its views do not overlap, it finds meters only while turning, when each camera swings along an arc of known radius.
- **A camera with an inertial sensor** finds meters only when speed changes.

| Motion | One camera | Stereo | Rig without overlap | Camera and IMU |
| --- | --- | --- | --- | --- |
| Straight, steady speed | No scale | Scale | No scale | No scale |
| Straight, changing speed | No scale | Scale | No scale | Scale |
| Turning | No scale | Scale | Scale | Scale, as the turn begins and ends |

Read the first row again. It describes a highway.

<details class="deep" markdown="1">
<summary>The math of motion and scale</summary>

**Image motion.** For a point at depth $Z$ and normalized position $(x,y)$, a camera with velocity $v$ and turning rate $\omega$ sees

$$\begin{bmatrix}\dot x\\\dot y\end{bmatrix}=
\frac1Z\begin{bmatrix}-1&0&x\\0&-1&y\end{bmatrix}v+
\begin{bmatrix}xy&-(1+x^2)&y\\1+y^2&-xy&-x\end{bmatrix}\omega.$$

Scale $v$ and every $Z$ together, and nothing changes.

**Stereo.** Relative depth error is $\sigma_Z/Z\approx Z\sigma_d/(fB)$. With $f=1000$ px, $B=0.5$ m, and $\sigma_d=0.5$ px, it reaches 10% at 100 m.

**Rig.** A camera mounted at $r$ moves by $t+(R-I)\,r$ when the vehicle moves by $t$ and turns by $R$. The term $(R-I)\,r$ is known in meters. Without a turn it is zero, and the ruler is gone.

</details>

## A loop that never looks back

1. **Track.** Find the same points in the next image.
2. **Estimate.** Find the one camera motion that explains how they moved. Ignore points that disagree, such as other cars.
3. **Refine.** Adjust the last few poses together, as in [bundle adjustment]({{ '/research/structure-from-motion/' | relative_url }}).
4. **Move on.** Keep a short memory and forget the rest.

Forgetting makes it fast, and forgetting makes it drift. A heading error of just 0.1° becomes 1.7 m sideways after one kilometer. A system that recognizes an old place can undo the damage. That is called SLAM.

## The inner ear

Close your eyes in a car, and you still feel it brake. An **inertial measurement unit (IMU)** has the same sense. It feels turning and force, hundreds of times per second, even in the dark.

{% include geometry/mems.html %}

It is also easily fooled. Resting on a desk, it reads 1 g upward. In free fall, it reads zero. It feels only what **pushes** on it, so it cannot sense speed, and it can confuse a tilt with an acceleration. A tilt error of 1° becomes 8.6 m of drift in ten seconds.

{% include geometry/chart-drift.html %}

Eyes and inner ear are perfect partners. One is slow and steady, and the other is fast and forgetful. Together they are called **visual-inertial odometry (VIO)**, and when speed changes, the IMU supplies the meters that the camera lacks. Try it.

{% include geometry/lab.html %}

<details class="deep" markdown="1">
<summary>The math of fusing a camera and an IMU</summary>

**What the IMU reads.** With orientation $R$, acceleration $\ddot p$, gravity $g$, and slowly changing biases $b$,

$$\tilde f=R^T(\ddot p-g)+b_a+\text{noise},\qquad \tilde\omega=\omega+b_g+\text{noise}.$$

**Why it drifts.** Over time $T$, an accelerometer bias grows to $\tfrac12b_aT^2$. A gyro bias tilts the estimate and grows to $\tfrac16g\,b_gT^3$.

**Preintegration.** All samples between two images are summed once, in the frame of the first image, into $\Delta R,\Delta v,\Delta p$. The sum does not depend on the pose being estimated, so it never has to be redone when that pose changes. [Forster et al.](https://arxiv.org/abs/1512.02363){% include geometry/cite.html k="forster" %} give the full derivation.

**Fusion.** Every error is divided by its expected noise, and the total is minimized over a short window.

$$\min\ \sum\|r_{\text{pixel}}\|^2_{\Sigma_v}+\sum\|r_{\text{IMU}}\|^2_{\Sigma_i}+\|r_{\text{past}}\|^2$$

{% include geometry/vio-arch.html %}

</details>

## Metrics and state of the art

Two numbers tell most of the story.

- **Drift** is the error built up per distance driven. At 1%, a system loses 1 m every 100 m.
- **Absolute trajectory error (ATE)** is the typical distance, in meters, between the estimated path and the true path after the two are aligned.

| Setup | Benchmark | Metric | Best | System |
| --- | --- | --- | ---: | --- |
| Stereo | [KITTI Odometry](https://www.cvlibs.net/datasets/kitti/eval_odometry.php){% include geometry/cite.html k="kitti" %}, car | Drift | 0.53% | SOFT2 |
| One camera, no calibration | KITTI Odometry, car | ATE | 20.0 m | [VGGT-Align](https://arxiv.org/html/2608.15260){% include geometry/cite.html k="align" %} |
| Six cameras | nuScenes, car | ATE | 0.140 m | OCC-VO, listed by [MRASfM](https://arxiv.org/html/2510.15467){% include geometry/cite.html k="mrasfm" %} |
| One camera, IMU | KITTI-360, car | Drift | 1.37% | FoundationVIO, run by [AnyVIO](https://arxiv.org/html/2611.26625){% include geometry/cite.html k="anyvio" %} |
| One camera, IMU | EuRoC, drone | ATE | 0.043 m | [ORB-SLAM3](https://arxiv.org/abs/2007.11898){% include geometry/cite.html k="orb3" %} |
| Stereo, IMU | EuRoC, drone, live, no loop closing | ATE | 0.066 m | [OKVIS2-X](https://arxiv.org/abs/2510.04612){% include geometry/cite.html k="okvis" %} |
| Stereo, IMU | EuRoC, drone, after the flight | ATE | 0.028 m | OKVIS2-X |
| Stereo, IMU, wheels | KAIST, highway | ATE | 29 m | [PL-VIWO2](https://arxiv.org/html/2509.21563){% include geometry/cite.html k="viwo" %} |

Best results in the papers cited here, as of December 2026. Many are reported by the authors of the winning system. Compare numbers only within one benchmark, because path lengths differ from meters to kilometers.

Drones in rooms are nearly solved. Highways are not.
{: .takeaway}

<details class="deep" markdown="1">
<summary>How each metric is defined and measured</summary>

{% include geometry/metrics.html from="1" to="99" %}

**The alignment trap.** Two paths must be overlaid before they are compared, and how they are overlaid changes the score.

{% include geometry/motion.html id="align" h="244" title="One estimate, three scores" alt="An estimated path is compared with the true path before alignment, after rotation and shift, and after rescaling. The error falls each time." note="A computed example. The estimate has a wrong scale and a slowly growing heading error. Lines join points with the same timestamp." %}

</details>

## Application to self-driving

Odometry is the quiet layer beneath a self-driving vehicle. It bridges the seconds when a map or satellite fix drops out, lines up sensor data from different moments, and gives the controller a smooth sense of motion.

### Half a meter

A US freeway lane is 3.6 m wide, and a truck may be 2.6 m wide. That leaves half a meter on each side, to be shared by everything that can go wrong. A [2026 truck benchmark](https://arxiv.org/html/2604.22040){% include geometry/cite.html k="highway" %} allows 0.20 m of sideways error.

{% include geometry/lane-budget.html %}

At a drift of 0.5%, a sideways error could use that up in 40 m, or 1.2 seconds. Odometry cannot hold a lane alone. It carries the vehicle from one correction to the next.

### The hardest easy road

A straight, empty highway looks like the easiest drive in the world. For odometry it is close to the worst. Steady speed silences the IMU. A straight road silences the rig. Distant scenery weakens stereo.

{% include geometry/motion.html id="scale" h="330" title="When does an IMU reveal scale?" alt="A truck speeds up, cruises and brakes. Scale uncertainty falls while speeding up and braking and barely changes while cruising." note="Uncertainty from a Kalman filter that estimates scale and accelerometer bias together, starting at ±25%. Noise levels are illustrative. Shaded bands mark changes in speed." %}

Real roads agree. [One study](https://arxiv.org/html/2509.21563) ran several systems on the [KAIST Urban dataset](https://doi.org/10.1177/0278364919843996){% include geometry/cite.html k="kaist" %}. A run failed if it did not finish or if its error passed 300 m.

| System | Sensors | Failed on highway | Failed in the city |
| --- | --- | ---: | ---: |
| VINS-Mono | One camera, IMU | 11 of 11 | 4 of 10 |
| VINS-Fusion | Stereo, IMU | 11 of 11 | 3 of 10 |
| OpenVINS | Stereo, IMU | 11 of 11 | 5 of 10 |
| PL-VIWO2 | Stereo, IMU, wheels | 0 of 11 | 0 of 10 |

What rescued them was a humble wheel sensor. It measures speed directly.

The best sensor is the one that still speaks when the others fall silent.
{: .takeaway}

## Which setup should you choose?

| Setup | Choose it when | Do not rely on it for |
| --- | --- | --- |
| One camera | Cost and size matter most | Meters |
| Stereo | You need meters at once, near things | Distant, open scenery |
| Camera rig | Views may be blocked | Scale on straight roads |
| Camera and IMU | Motion is fast, as with drones and headsets | Scale at constant speed |
| Rig, IMU, and wheels | You are building a road vehicle | Global position |

Whatever you choose, ask one question first: *where do its meters come from, and when?* The [next article]({{ '/research/vggt/' | relative_url }}) looks at a model that answers without a ruler at all.

## References

{% include geometry/references.html %}
