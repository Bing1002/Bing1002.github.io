---
layout: default
permalink: /
home: true
excerpt: "Bing Zha is a machine learning engineer at Torc Robotics working on 3D perception, camera-based localization and large-scale deep learning for autonomous trucks."
topics:
  - title: Visual Perception
    topic_icon: vision
    url: /research/research-7/
    excerpt: Object detection, semantic segmentation, and multi-task learning for visual scene understanding.
  - title: Multi-View Geometry
    topic_icon: geometry
    url: /research/research-6/
    excerpt: Geometric correspondences, structure from motion, and 3D reconstruction through classical and learning-based approaches.
  - title: Localization and Mapping
    topic_icon: location
    url: /research/research-2/
    excerpt: Visual odometry, map-based localization, and learning-based methods for estimating pose and motion.
  - title: Deep Learning Systems
    topic_icon: layers
    url: /posts/2026/01/multi-task-learning/
    excerpt: Distributed training, model optimization, and large-scale evaluation of deep learning models.
featured_posts:
  - multi-view-keypoint-detection-loss
  - localization-and-mapping-without-hd-maps
redirect_from:
  - /about/
  - /about.html
---

  <div class="bio">
    <p class="intro-copy">I am a Machine Learning Engineer at <a href="https://torc.ai/">Torc Robotics</a>, working on perception, 3D geometry, and visual localization for autonomous trucks.</p>
    <p>My background is in photogrammetry and geometric computer vision. I am particularly interested in bringing geometric reasoning and deep learning together to understand the physical world, and in building scalable systems for training and evaluating these models.</p>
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
