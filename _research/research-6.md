---
title: "Structure from Motion: How Ordinary Photos Become 3D"
excerpt: "How parallax reveals depth, why rotation alone cannot, and what limits the precision of a 3D reconstruction."
date: 2026-12-28 12:01:00 -0500
permalink: /research/structure-from-motion/
redirect_from: /research/research-6/
guide: sfm
collection: research
research_topic: geometric-computer-vision
order: 1
---

## The core problem

Light travels in straight lines. A pixel records the **direction** it came from, but not the **distance** it traveled. Every photo loses one dimension. **Structure from Motion (SfM)** wins it back.

<div class="core">
  <p>Given only directions, recover positions.</p>
  <div>$$\min_{\text{cameras},\,\text{points}}\ \sum_{\text{observations}}\big\|\,\text{measured pixel}-\text{predicted pixel}\,\big\|^2$$</div>
</div>

- **What physics gives.** Two rays that reach the same fixed point from different places must cross there.
- **What is missing.** Nobody tells us where the rays start. Cameras and points must be found together, and [enough shared points](https://doi.org/10.1038/293133a0){% include geometry/cite.html k="lh" %} make that possible.
- **What stays unknown.** The overall size. A dollhouse and a mansion can give identical photos.

## Depth hides in motion

Hold up a finger and switch between your eyes. The finger jumps, and the wall behind it barely moves. That jump is depth.

<figure>
  <img src="{{ '/images/sfm-rays.svg' | relative_url }}" width="600" height="266" alt="Two possible positions project onto one pixel in camera A. A sideways step to camera B separates their projections.">
  <figcaption>Top view. The gray bars are virtual image planes. The green and orange dots are alternative locations of one feature. Only camera B can distinguish them.</figcaption>
</figure>

With two parallel views a distance $B$ apart, a point that shifts by $d$ pixels lies at depth

$$Z=\frac{fB}{d}.$$

One small number carries all the depth, so small mistakes matter. Move the sliders and see what a single pixel costs.

{% include geometry/lab.html %}

The price rises with the **square** of distance. A point ten times farther away is a hundred times less certain. The cure is a wider step, because rays that meet at a clear angle leave less room for doubt.

{% include geometry/uncertainty.html %}

Turning your head does not help. Everything shifts together, near and far alike.

To see depth, you have to move.
{: .takeaway}

<details class="deep" markdown="1">
<summary>The math of depth</summary>

**Precision.** Differentiating $Z=fB/d$ gives $\sigma_Z=\dfrac{Z^2}{fB}\,\sigma_d$. With $f=1000$ px, $B=0.5$ m, and half a pixel of error, that is 0.1 m at 10 m and 10 m at 100 m.

**Rotation.** Write a point as $X=Zx$ along its ray $x$. After a pure rotation its pixel is $\pi(KRZx)=\pi(KRx)$. The depth cancels, so no rotation can reveal it.

**Corners.** Matching a patch gives a position covariance of about $\sigma_I^2\big(\sum\nabla I\,\nabla I^T\big)^{-1}$, where $\sigma_I$ is image noise. A blank wall has no gradient, an edge has one direction, and a corner has both. That is why detectors look for corners.

</details>

## From photos to a world

Imagine a thousand photos of a cathedral, taken by strangers. No positions, no order. SfM grows a world from two of them.

1. **Match.** Find corners that look alike in different photos. Each match is only a guess.
2. **Verify.** Keep the matches that agree on one camera motion. A true match must fall on a single line in the other image.
3. **Begin.** Take two photos with a clear angle between them and compute the first 3D points.
4. **Grow.** A new photo that sees known points can be placed. It then adds points of its own.

{% include geometry/epipolar.html %}

The weak link is recognition, not geometry. Blank walls offer nothing to match. Repeated windows offer too much. Moving cars tell a different story from the street behind them.

<details class="deep" markdown="1">
<summary>The math of matching, and the full algorithm</summary>

**The epipolar constraint.** Let $x_1$ and $x_2$ be the rays to one point from two cameras related by $R,t$. The two rays and the baseline lie in one plane, so

$$x_2^T[t]_\times R\,x_1=0.$$

The unknown depths are gone. A match can be tested before any 3D point exists.

**Rejecting bad matches.** RANSAC tries small random samples and keeps the motion that most matches support. If half the matches are good, 146 samples of five points give a 99% chance of drawing at least one clean sample.

{% include geometry/sfm-flow.html %}

~~~text
matches = verify_geometry(match_features(images))
map     = triangulate(best_pair(matches))
while some image can still be placed:
    image = the one that sees the most known points
    place the camera, reject outliers
    add new points, remove bad ones
    adjust all cameras and points together
~~~

</details>

## Let everything settle

Each new camera inherits the errors of the last, and a long chain bends. **Bundle adjustment** straightens it.

Picture every observation as a spring between a camera and a point. Release them all at once, and the whole structure settles into the shape that strains the springs least.

A thousand cameras and a hundred thousand points make 306,000 unknowns. That sounds hopeless, but **points never pull on each other directly**. Remove them one by one, and only 6,000 unknowns remain.

{% include geometry/sparsity.html %}

<details class="deep" markdown="1">
<summary>The math of bundle adjustment</summary>

If pixel noise is Gaussian, the most likely cameras and points minimize

$$\sum_{i,j}\rho\big(\|u_{ij}-\pi_i(R_iX_j+t_i)\|^2\big),$$

where the robust loss $\rho$ limits the pull of bad matches. Each step solves a linear system with camera updates $c$ and point updates $q$.

$$\begin{bmatrix}U&W\\W^T&V\end{bmatrix}\begin{bmatrix}c\\q\end{bmatrix}=\begin{bmatrix}a\\b\end{bmatrix}
\quad\Rightarrow\quad (U-WV^{-1}W^T)\,c=a-WV^{-1}b.$$

$V$ is made of independent 3 × 3 blocks, one per point, so inverting it is cheap.

</details>

## Metrics and state of the art

Two numbers tell most of the story.

- **Pose AUC at θ** is the share of camera pairs placed correctly, averaged over all error limits up to θ degrees. Higher is better, and a small θ demands precision.
- **Position error** is the distance in meters between estimated and true camera positions.

| Task | Benchmark | Metric | Best | System |
| --- | --- | --- | ---: | --- |
| Precise photos | ETH3D | AUC at 1° | 53.0 | [GLUEMAP](https://arxiv.org/html/2605.26103){% include geometry/cite.html k="gluemap" %}, hybrid |
| Few tourist photos | IMC 2021, 5 images | AUC at 3° | 54.3 | GLUEMAP |
| Many tourist photos | IMC 2021, all images | AUC at 3° | 76.9 | GLOMAP with SIFT |
| Single objects | CO3Dv2, 10 images | AUC at 30° | 90.3 | GLUEMAP |
| Large buildings | LaMAR, thousands of images | AUC at 10° | 59.1 | GLUEMAP |
| Highway drive | KITTI 01 | Median position error | 0.6 m | [MRASfM](https://arxiv.org/html/2510.15467){% include geometry/cite.html k="mrasfm" %}, camera rig |
| City drives | nuScenes | Position error | 0.124 m | MRASfM |

Best results in the papers cited here, as of December 2026. Many are reported by the authors of the winning system.

Learned models find the right neighborhood, and geometry finds the exact point. The best systems now combine the two.
{: .takeaway}

<details class="deep" markdown="1">
<summary>How each metric is defined and measured</summary>

{% include geometry/metrics.html from="1" to="99" %}

</details>

## Application to self-driving

SfM works behind the scenes of autonomous driving. It builds maps, calibrates cameras, and creates the reference poses that other systems learn from. Yet a road is one of the hardest places for it.

### The road ahead is the hardest to see

Driving forward creates almost no sideways motion toward the place you are heading. A sign beside the road sweeps past and gives itself away. A sign straight ahead only grows. At 5° from the direction of travel, depth is already **11 times** less certain than at the side.

{% include geometry/motion.html id="parallax" h="244" title="What does driving forward reveal?" alt="Top view of a truck driving toward three landmarks. Uncertainty ellipses shrink for landmarks beside the road and stay long for the one straight ahead." note="Top view, computed from the bearing equations. Each ellipse is a one-sigma region that starts at ±20 m. The bearing noise is exaggerated so the shapes are visible." %}

### Many eyes on one body

The cameras on a vehicle are bolted together at known distances. Solve for the body instead of each camera, and the unknowns shrink to about a sixth for six cameras. The known distances also bring back **real meters**. On a KITTI highway drive, [MRASfM](https://arxiv.org/html/2510.15467) uses this idea to cut the median error from 1.5 m to 0.6 m.

### Two hundred meters away

A loaded truck needs 150 to 200 m to stop from 120 km/h, according to [TruckDrive](https://arxiv.org/html/2603.02413){% include geometry/cite.html k="truckdrive" %}, a 2026 dataset from Torc Robotics, where I work, and Princeton. At that range, camera depth has nearly dissolved.

{% include geometry/chart-range.html %}

The farther you must see, the wider you must stand, or the more senses you need.
{: .takeaway}

## What to remember

SfM needs no training and no special hardware. It asks one question of every pixel: *does this agree with everything else?* When the answer is no, it leaves a hole instead of inventing a wall.

Its limits are honest ones. It cannot see depth without motion, size without a ruler, or anything at all on a blank wall. The [next article]({{ '/research/visual-odometry/' | relative_url }}) asks what happens when the camera cannot stop to think.

<details class="deep" markdown="1">
<summary>Software and further reading</summary>

- **[COLMAP](https://colmap.github.io/tutorial.html)**, the standard tool, with a clear tutorial. Its design is described in [*Structure-from-Motion Revisited*](https://openaccess.thecvf.com/content_cvpr_2016/papers/Schonberger_Structure-From-Motion_Revisited_CVPR_2016_paper.pdf){% include geometry/cite.html k="colmap" %}.
- **[Ceres Solver](https://github.com/ceres-solver/ceres-solver/blob/master/examples/simple_bundle_adjuster.cc)**, for a bundle adjuster that fits on one page.
- **[*Bundle Adjustment: A Modern Synthesis*](https://www.cs.jhu.edu/~misha/ReadingSeminar/Papers/Triggs00.pdf)**{% include geometry/cite.html k="triggs" %}, for the full theory.

</details>

## References

{% include geometry/references.html %}
