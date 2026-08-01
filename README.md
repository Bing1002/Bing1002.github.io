# bing1002.github.io

Personal academic website of [Bing Zha](https://bing1002.github.io) — Machine Learning
Engineer at Torc Robotics, working on perception, 3D geometry and localization for
autonomous trucks.

Built with [Jekyll](https://jekyllrb.com) and hosted on GitHub Pages. The design started
from the [Minimal Mistakes](https://mademistakes.com/work/minimal-mistakes-jekyll-theme/)
theme (via [academicpages](https://github.com/academicpages/academicpages.github.io)) and
has since been trimmed and restyled.

## Running locally

```bash
bundle install
bundle exec jekyll serve --config _config.yml,_config.dev.yml
```

The site is then at <http://localhost:4000>. Requires Ruby 3.x.

## Where things live

| Path | Contents |
| --- | --- |
| `_pages/` | Standalone pages: about (home), research, teaching, blog |
| `_research/` | Research project entries, rendered as cards on `/research/` |
| `_posts/` | Blog posts, `YYYY-MM-DD-title.md` |
| `_teaching/` | Courses taught |
| `_data/navigation.yml` | The top navigation bar |
| `_config.yml` | Site title, author profile, social links, collections |
| `_sass/_custom.scss` | All site-specific styling (loaded last, overrides the theme) |
| `_sass/_variables.scss` | Design tokens: colours, type scale, fonts |
| `images/`, `files/` | Figures and PDFs |

## Adding content

**A blog post** — create `_posts/YYYY-MM-DD-slug.md`:

```yaml
---
title: "Post title"
excerpt: "One-line summary shown on the blog index."
date: 2026-01-19
permalink: /posts/2026/01/slug/
---
```

**A research project** — create `_research/research-N.md`:

```yaml
---
title: "Project title"
excerpt: "One-line summary shown on the project card."
collection: research
header:
  teaser: figure.png   # optional, from images/
---
```

## Adding media to a post

### Math

MathJax 3 is configured in `_includes/head/custom.html`. Inline math uses single dollars,
display math uses doubles on their own paragraph:

```markdown
The loss is $\mathcal{L} = \sum_i w_i \mathcal{L}_i$ over $T$ tasks.

$$\mathcal{L} = \sum_i \frac{1}{2\sigma_i^2}\mathcal{L}_i + \log\sigma_i$$
```

Wide equations scroll inside their own box rather than widening the page.

### Code

Fenced blocks with a language tag; Rouge highlights them at build time.

````markdown
```python
def soft_argmax(heatmap, tau=1.0):
    return ...
```
````

### Images

Put the file in `images/`, then use a `<figure>` so it gets a caption:

```html
<figure>
  <img src="{{ site.baseurl }}/images/my-figure.png" alt="What the figure shows" loading="lazy">
  <figcaption>Caption, and a source link if the data came from somewhere.</figcaption>
</figure>
```

Downscale before committing — a 3000px screenshot to serve at 700px is wasted bandwidth:

```bash
sips -Z 1400 -s format jpeg -s formatOptions 82 big.png --out images/my-figure.jpg
```

**On third-party images:** don't copy them onto this site. Screenshots from a company
presentation, figures from a paper, press photos — these are someone else's copyright, and
a personal site republishing them is not obviously fair use. The safe options are: draw
your own (see *Diagrams* below), use something explicitly licensed for reuse (CC-BY, with
attribution), or link to the original rather than embedding it.

### GIFs and video

An animated GIF works as a plain `<img>`, but GIF is a terrible video codec — an MP4 is
routinely 10× smaller for the same clip. For anything longer than a second or two:

```html
<figure>
  <video autoplay loop muted playsinline src="{{ site.baseurl }}/images/clip.mp4"></video>
  <figcaption>Silent looping clip, behaves like a GIF at a fraction of the size.</figcaption>
</figure>
```

For third-party video, **embed rather than copy** — an iframe streams from the source and
raises none of the copyright questions that re-hosting does. `.video-embed` keeps a 16:9
box responsive (the theme's fitVids also handles bare iframes):

```html
<div class="video-embed">
  <iframe src="https://www.youtube.com/embed/VIDEO_ID"
          title="Talk title" allowfullscreen loading="lazy"></iframe>
</div>
```

### Diagrams

For architecture and flow diagrams, hand-written SVG beats an exported PNG: it stays sharp
at any size, the text is selectable and searchable, and it can follow the page theme.

Put the file in `_includes/figures/` and pull it in:

```liquid
<figure>
  <div class="figure-scroll">
    {% include figures/av-stack.svg %}
  </div>
  <figcaption>What the diagram shows.</figcaption>
</figure>
```

The include must be *inline* SVG, not an `<img src="...svg">` — an image can't see the page
theme. Inside the SVG, put a `<style>` block with a `prefers-color-scheme` query so it
works in both:

```xml
<style>
  .box { fill: rgba(127,127,127,0.08); stroke: currentColor; }
  .t   { fill: #26313f; }
  @media (prefers-color-scheme: dark) {
    .t { fill: #d3dae3; }
  }
</style>
```

Use `viewBox` and no fixed `width`/`height` so it scales. `_includes/figures/av-stack.svg`
is a worked example. Always include `<title>` and `<desc>` — they are what a screen reader
announces.

## Licence

Theme code is MIT licensed (see `LICENSE`). Site content is © Bing Zha.
