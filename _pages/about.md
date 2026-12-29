---
layout: default
permalink: /
home: true
excerpt: "Bing Zha is a machine learning engineer at Torc Robotics working on 3D perception, visual localization, and deep learning systems for autonomous driving."
topics:
  - title: Visual Perception
    topic_icon: vision
    url: /research/research-7/
    excerpt: Object detection, tracking, semantic segmentation, and human pose and action understanding.
  - title: Geometric Computer Vision
    topic_icon: geometry
    url: /research/#geometric-computer-vision
    excerpt: Camera calibration, multi-view geometry, structure from motion, and differentiable 3D reconstruction.
  - title: Localization and Mapping
    topic_icon: location
    url: /research/research-2/
    excerpt: Visual-inertial odometry, map-based localization, and learned representations for spatial and temporal reasoning.
  - title: Deep Learning Systems
    topic_icon: layers
    url: /research/
    excerpt: Self-supervised and multi-task learning, distributed training, model evaluation, and efficient deployment.
featured_posts:
  - multi-view-keypoint-detection-loss
  - localization-and-mapping-without-hd-maps
redirect_from:
  - /about/
  - /about.html
---

  <div class="bio">
    <p class="intro-copy">I am a Machine Learning Engineer at <a href="https://torc.ai/">Torc Robotics</a>, working on 3D perception, visual localization, and deep learning systems for autonomous driving.</p>
    <p>My background spans photogrammetry, geometric computer vision, and machine learning. I am particularly interested in integrating geometric reasoning with deep learning, from self-supervised representation learning and differentiable 3D reconstruction to large-scale model training and evaluation.</p>
    {% for tab in site.data.navigation.main %}
      <section>
        <div class="section-head">
          <h2>{{ tab.title }}</h2>
          <a href="{{ tab.url | relative_url }}" aria-label="View all {{ tab.title }}">View all <span aria-hidden="true">→</span></a>
        </div>
        {% if tab.url == '/research/' %}
          {% for post in page.topics %}
            {% include archive-single.html %}
          {% endfor %}
        {% elsif tab.url == '/blog/' %}
          {% for post in site.posts %}
            {% if page.featured_posts contains post.slug %}
              {% include archive-single.html %}
            {% endif %}
          {% endfor %}
        {% endif %}
      </section>
    {% endfor %}
  </div>
