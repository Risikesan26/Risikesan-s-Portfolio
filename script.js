/* ==========================================================================
   RISIKESAN YOGESWARAN — ISSUE #01: THE BOUNDARY BUILDER
   Interactive Comic Engine & Story Controls
   ========================================================================== */

(function () {
  'use strict';

  const pages = Array.from(document.querySelectorAll('.comic-page'));
  const navLinks = Array.from(document.querySelectorAll('.chapter-nav a, .mobile-drawer a'));
  const pageCounterEl = document.getElementById('page-counter');
  const progressFillEl = document.getElementById('reading-progress');
  const modeToggleBtn = document.getElementById('mode-toggle');
  const modeLabelEl = document.getElementById('mode-label');
  const flipPrevBtn = document.getElementById('flip-prev');
  const flipNextBtn = document.getElementById('flip-next');
  const flipStatusEl = document.getElementById('flip-status');
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const mobileDrawer = document.getElementById('mobile-drawer');
  const scrollTopBtn = document.getElementById('scroll-top-btn');
  const parallaxBoxes = Array.from(document.querySelectorAll('[data-parallax]'));
  const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let isFlipMode = false;
  let currentPageIndex = 0;
  let scrollAnimFrame = null;
  let wheelAnimFrame = null;
  let wheelTargetY = window.scrollY;
  let wheelCurrentY = window.scrollY;

  /* ------------------------------------------------------------------------
     CUSTOM EASED SMOOTH SCROLL + SILKY MOMENTUM WHEEL
  ------------------------------------------------------------------------ */
  function cancelWheelMomentum() {
    if (wheelAnimFrame !== null) {
      cancelAnimationFrame(wheelAnimFrame);
      wheelAnimFrame = null;
    }
    wheelTargetY = window.scrollY;
    wheelCurrentY = window.scrollY;
  }

  function cancelSmoothScroll() {
    if (scrollAnimFrame !== null) {
      cancelAnimationFrame(scrollAnimFrame);
      scrollAnimFrame = null;
    }
  }

  window.addEventListener('touchstart', () => {
    cancelSmoothScroll();
    cancelWheelMomentum();
  }, { passive: true });

  window.addEventListener('mousedown', () => {
    cancelSmoothScroll();
    cancelWheelMomentum();
  }, { passive: true });

  const canSmoothWheel = !prefersReducedMotion &&
    window.matchMedia &&
    window.matchMedia('(pointer: fine)').matches;

  if (canSmoothWheel) {
    window.addEventListener('wheel', (e) => {
      if (e.ctrlKey || isFlipMode) return;
      const modalOpen = document.getElementById('mission-modal-backdrop')?.classList.contains('open');
      if (modalOpen) return;

      e.preventDefault();
      cancelSmoothScroll();

      let delta = e.deltaY;
      if (e.deltaMode === 1) delta *= 32;
      else if (e.deltaMode === 2) delta *= window.innerHeight;

      const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      if (wheelAnimFrame === null) {
        wheelCurrentY = window.scrollY;
        wheelTargetY = window.scrollY;
      }
      wheelTargetY = Math.max(0, Math.min(maxY, wheelTargetY + delta));

      if (wheelAnimFrame === null) {
        let lastTime = performance.now();
        function glide(now) {
          const dt = Math.min(32, now - lastTime);
          lastTime = now;
          const factor = 1 - Math.pow(0.84, dt / 16.67);
          wheelCurrentY += (wheelTargetY - wheelCurrentY) * factor;

          if (Math.abs(wheelTargetY - wheelCurrentY) < 0.6) {
            window.scrollTo(0, wheelTargetY);
            wheelAnimFrame = null;
          } else {
            window.scrollTo(0, wheelCurrentY);
            wheelAnimFrame = requestAnimationFrame(glide);
          }
        }
        wheelAnimFrame = requestAnimationFrame(glide);
      }
    }, { passive: false });
  }

  function smoothScrollTo(targetY, baseDuration = 760) {
    cancelSmoothScroll();
    cancelWheelMomentum();
    const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const destY = Math.max(0, Math.min(maxY, targetY));

    if (prefersReducedMotion) {
      window.scrollTo(0, destY);
      return;
    }

    const startY = window.scrollY;
    const distance = destY - startY;
    if (Math.abs(distance) < 4) {
      window.scrollTo(0, destY);
      return;
    }

    const duration = Math.min(1050, Math.max(460, baseDuration + Math.abs(distance) * 0.14));
    const startTime = performance.now();

    function easeInOutQuart(t) {
      return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
    }

    function step(now) {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      window.scrollTo(0, startY + distance * easeInOutQuart(t));
      if (t < 1) {
        scrollAnimFrame = requestAnimationFrame(step);
      } else {
        scrollAnimFrame = null;
        wheelTargetY = destY;
        wheelCurrentY = destY;
      }
    }

    scrollAnimFrame = requestAnimationFrame(step);
  }

  /* ------------------------------------------------------------------------
     FLOATING COMIC SFX GENERATOR
  ------------------------------------------------------------------------ */
  function spawnSFX(text, x, y, color = '#FFD43B') {
    const el = document.createElement('div');
    el.className = 'floating-sfx';
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.color = color;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 860);
  }

  /* ------------------------------------------------------------------------
     PAGE STATE, NAV HIGHLIGHT & PROGRESS BAR
  ------------------------------------------------------------------------ */
  function updateActivePageUI(index) {
    const clamped = Math.max(0, Math.min(pages.length - 1, index));
    currentPageIndex = clamped;
    const activePage = pages[clamped];
    const activeId = activePage ? activePage.id : 'page-cover';

    if (pageCounterEl) {
      pageCounterEl.textContent = `PAGE 0${clamped + 1} / 0${pages.length}`;
    }

    navLinks.forEach((link) => {
      const target = link.getAttribute('href');
      link.classList.toggle('active', target === `#${activeId}`);
    });

    if (isFlipMode) {
      pages.forEach((p, idx) => {
        p.classList.toggle('active-flip-page', idx === clamped);
        if (idx === clamped) {
          p.querySelectorAll('.comic-reveal').forEach((r) => r.classList.add('in-view'));
        }
      });

      if (flipStatusEl) {
        const chapterName = activePage.dataset.chapter || `PAGE 0${clamped + 1}`;
        flipStatusEl.textContent = `PG 0${clamped + 1}/0${pages.length} · ${chapterName}`;
      }
      if (flipPrevBtn) flipPrevBtn.disabled = clamped === 0;
      if (flipNextBtn) flipNextBtn.disabled = clamped === pages.length - 1;

      if (progressFillEl) {
        const pct = ((clamped + 1) / pages.length) * 100;
        progressFillEl.style.width = `${pct}%`;
      }
    }
  }

  function goToPageById(targetId) {
    const cleanId = targetId.replace(/^#/, '');
    const idx = pages.findIndex((p) => p.id === cleanId);
    if (idx === -1) return;

    if (mobileDrawer) mobileDrawer.classList.remove('open');

    if (isFlipMode) {
      updateActivePageUI(idx);
      smoothScrollTo(0, 460);
    } else {
      const el = pages[idx];
      const topY = idx === 0 ? 0 : el.getBoundingClientRect().top + window.scrollY - 82;
      smoothScrollTo(topY);
    }
  }

  if (scrollTopBtn) {
    scrollTopBtn.addEventListener('click', () => {
      smoothScrollTo(0, 720);
    });
  }

  /* Wire all internal hash anchors to respect both Scroll & Flip modes */
  document.querySelectorAll('a[href^="#page-"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      e.preventDefault();
      goToPageById(anchor.getAttribute('href'));
    });
  });

  /* Mobile Drawer Toggle */
  if (mobileMenuBtn && mobileDrawer) {
    mobileMenuBtn.addEventListener('click', () => {
      const isOpen = mobileDrawer.classList.toggle('open');
      mobileMenuBtn.setAttribute('aria-expanded', String(isOpen));
    });
  }

  /* ------------------------------------------------------------------------
     SCROLL MODE vs FLIP-BOOK READER MODE
  ------------------------------------------------------------------------ */
  function toggleFlipMode() {
    isFlipMode = !isFlipMode;
    document.body.classList.toggle('flip-mode', isFlipMode);

    if (modeToggleBtn) {
      modeToggleBtn.classList.toggle('is-flip', isFlipMode);
      modeToggleBtn.setAttribute('aria-pressed', String(isFlipMode));
    }
    if (modeLabelEl) {
      modeLabelEl.textContent = isFlipMode ? 'FLIP MODE' : 'SCROLL MODE';
    }

    if (isFlipMode) {
      pages.forEach((p) => {
        p.style.removeProperty('--page-rx');
        p.style.removeProperty('--page-scale');
      });
      updateActivePageUI(currentPageIndex);
      smoothScrollTo(0, 420);
    } else {
      pages.forEach((p) => p.classList.remove('active-flip-page'));
      const target = pages[currentPageIndex];
      if (target) {
        setTimeout(() => {
          const topY = currentPageIndex === 0 ? 0 : target.getBoundingClientRect().top + window.scrollY - 82;
          window.scrollTo(0, topY);
        }, 20);
      }
      scheduleScrollUpdate();
    }
  }

  if (modeToggleBtn) {
    modeToggleBtn.addEventListener('click', (e) => {
      const rect = modeToggleBtn.getBoundingClientRect();
      toggleFlipMode();
      spawnSFX(
        isFlipMode ? 'FLIP BOOK!' : 'SCROLL ON!',
        rect.left + rect.width / 2,
        rect.bottom + 26,
        isFlipMode ? '#22D3EE' : '#FFD43B'
      );
    });
  }

  if (flipPrevBtn) {
    flipPrevBtn.addEventListener('click', () => {
      if (currentPageIndex > 0) {
        updateActivePageUI(currentPageIndex - 1);
        smoothScrollTo(0, 420);
      }
    });
  }

  if (flipNextBtn) {
    flipNextBtn.addEventListener('click', () => {
      if (currentPageIndex < pages.length - 1) {
        updateActivePageUI(currentPageIndex + 1);
        smoothScrollTo(0, 420);
      }
    });
  }

  /* Scroll Progress, Active Chapter Tracking & Smooth Panel Parallax */
  let scrollTicking = false;

  function updateParallax() {
    if (prefersReducedMotion || isFlipMode) return;
    const vh = window.innerHeight || 1;
    parallaxBoxes.forEach((box) => {
      const img = box.querySelector('img');
      if (!img) return;
      const rect = box.getBoundingClientRect();
      if (rect.bottom < -60 || rect.top > vh + 60) return;
      const strength = Number(box.dataset.parallax || 12);
      const progress = ((rect.top + rect.height / 2) - vh / 2) / (vh / 2);
      const clamped = Math.max(-1, Math.min(1, progress));
      const offsetY = (clamped * strength).toFixed(2);
      img.style.setProperty('--parallax-y', `${offsetY}px`);
    });
  }

  function updateScrollMetrics() {
    scrollTicking = false;
    if (isFlipMode) return;

    const scrollTop = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? Math.min(100, Math.max(8, (scrollTop / docHeight) * 100)) : 20;
    if (progressFillEl) {
      progressFillEl.style.width = `${pct}%`;
    }

    if (scrollTopBtn) {
      scrollTopBtn.classList.toggle('visible', scrollTop > 420);
    }

    let activeIdx = 0;
    const triggerY = scrollTop + window.innerHeight * 0.34;
    pages.forEach((p, idx) => {
      if (triggerY >= p.offsetTop) {
        activeIdx = idx;
      }
    });
    updateActivePageUI(activeIdx);
    updateParallax();
  }

  function scheduleScrollUpdate() {
    if (!scrollTicking) {
      scrollTicking = true;
      requestAnimationFrame(updateScrollMetrics);
    }
  }

  window.addEventListener('scroll', scheduleScrollUpdate, { passive: true });
  window.addEventListener('resize', scheduleScrollUpdate, { passive: true });

  /* ------------------------------------------------------------------------
     STAGGERED COMIC PANEL SCROLL REVEAL
  ------------------------------------------------------------------------ */
  const revealEls = document.querySelectorAll('.comic-reveal');
  if ('IntersectionObserver' in window && !prefersReducedMotion) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const delay = Number(entry.target.dataset.delay || 0);
          setTimeout(() => entry.target.classList.add('in-view'), delay);
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -36px 0px' }
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('in-view'));
  }

  /* ------------------------------------------------------------------------
     INTERACTIVE COVER SPEECH BUBBLE DIALOGUE
  ------------------------------------------------------------------------ */
  const coverSpeechEl = document.getElementById('cover-speech');
  const coverSpeechTextEl = document.getElementById('cover-speech-text');
  const coverLines = [
    { text: "Hi! I'm Risikesan — I build AI and real hardware that actually work!", sfx: 'HELLO!' },
    { text: 'I train AI models on my laptop and run them on real devices like Raspberry Pi & ESP32.', sfx: 'ZAP!' },
    { text: 'Scroll down — or try Flip Mode up top — to read my story and see my builds!', sfx: 'NICE!' },
    { text: "Open to internships, freelance projects, and full-time roles. Let's build!", sfx: 'TEAM UP!' }
  ];
  let speechIdx = 0;

  if (coverSpeechEl && coverSpeechTextEl) {
    coverSpeechEl.addEventListener('click', (e) => {
      speechIdx = (speechIdx + 1) % coverLines.length;
      coverSpeechTextEl.textContent = coverLines[speechIdx].text;
      spawnSFX(coverLines[speechIdx].sfx, e.clientX, e.clientY - 12, '#FFD43B');
    });
  }

  /* ------------------------------------------------------------------------
     CHAPTER 02: ARSENAL CATEGORY FILTER & INTERACTIVE TEST-FIRE SFX
  ------------------------------------------------------------------------ */
  const filterBtns = Array.from(document.querySelectorAll('.filter-btn'));
  const powerCards = Array.from(document.querySelectorAll('.power-card'));

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.filter;
      filterBtns.forEach((b) => {
        const isActive = b === btn;
        b.classList.toggle('active', isActive);
        b.setAttribute('aria-pressed', String(isActive));
      });
      powerCards.forEach((card) => {
        const match = cat === 'all' || card.dataset.category === cat;
        card.classList.toggle('is-hidden', !match);
        if (match) {
          card.classList.add('in-view');
          card.classList.remove('filter-pop');
          void card.offsetWidth;
          card.classList.add('filter-pop');
        }
      });
    });
  });

  const sfxColors = ['#FFD43B', '#22D3EE', '#FF3B4E', '#00C875'];
  function triggerPowerCard(card, index, x, y) {
    const sfx = card.dataset.sfx || 'POWER UP!';
    const color = sfxColors[index % sfxColors.length];
    spawnSFX(sfx, x, y, color);
    card.classList.add('is-fired');
    setTimeout(() => card.classList.remove('is-fired'), 380);
  }

  powerCards.forEach((card, i) => {
    card.addEventListener('click', (e) => {
      triggerPowerCard(card, i, e.clientX, e.clientY - 10);
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const rect = card.getBoundingClientRect();
        triggerPowerCard(card, i, rect.left + rect.width / 2, rect.top + 24);
      }
    });
  });

  /* ------------------------------------------------------------------------
     CHAPTER 03: INTERACTIVE MISSION BRIEF STORY MODAL
  ------------------------------------------------------------------------ */
  const missionData = {
    swarm: {
      code: 'PROJECT #01 // MULTI-AGENT AI',
      title: 'Global Tech Trend Intelligence Swarm',
      image: 'assets/mission-swarm.jpg',
      sfx: 'SWARM!!',
      sfxColor: '#22D3EE',
      tags: ['Multi-Agent AI', 'Python', 'Flask', 'Gemini API'],
      beats: [
        {
          label: '01 // THE PROBLEM',
          text: 'New tech moves fast. Research labs publish papers while startups launch products, making it hard to track what actually matters.'
        },
        {
          label: '02 // WHAT I BUILT',
          text: 'Built a multi-agent AI app with Python, Flask, and the Gemini API. Separate AI agents scan research papers and startup news automatically.'
        },
        {
          label: '03 // THE RESULT',
          text: 'All findings are combined and scored into one easy-to-read report so rising tech trends stand out early.'
        }
      ]
    },
    corn: {
      code: 'PROJECT #02 // COMPUTER VISION',
      title: 'Corn Leaf Disease Classifier',
      image: 'assets/mission-corn.jpg',
      sfx: 'SCAN!!',
      sfxColor: '#00C875',
      tags: ['Deep Learning', 'CNN', 'MobileNetV2', 'Computer Vision'],
      beats: [
        {
          label: '01 // THE PROBLEM',
          text: 'Plant diseases can spread across corn farms fast if farmers cannot spot them early enough.'
        },
        {
          label: '02 // WHAT I BUILT',
          text: 'Trained both a custom CNN and a fast MobileNetV2 vision model to tell healthy corn leaves apart from diseased ones.'
        },
        {
          label: '03 // THE RESULT',
          text: 'Farmers can snap a leaf photo on a phone and get a quick check right in the field — no lab wait needed.'
        }
      ]
    },
    taptrivia: {
      code: 'PROJECT #03 // HARDWARE + AI',
      title: 'TapTrivia — RFID Quiz Game',
      image: 'assets/mission-taptrivia.jpg',
      sfx: 'TAP! ZAP!',
      sfxColor: '#FFD43B',
      tags: ['ESP32', 'RFID', 'Embedded', 'AI'],
      beats: [
        {
          label: '01 // THE PROBLEM',
          text: 'Screen-only quizzes can get dull. Learning in groups is much more fun when players can physically interact together.'
        },
        {
          label: '02 // WHAT I BUILT',
          text: 'Built an ESP32 tabletop quiz box with an RFID card scanner, LCD screen, glowing LED feedback, and AI-powered questions.'
        },
        {
          label: '03 // THE RESULT',
          text: 'Players simply tap their RFID cards to answer and see instant live scores across multiple subjects.'
        }
      ]
    }
  };

  const modalBackdrop = document.getElementById('mission-modal-backdrop');
  const modalKicker = document.getElementById('modal-kicker');
  const modalTitle = document.getElementById('modal-title');
  const modalImg = document.getElementById('modal-img');
  const modalSfx = document.getElementById('modal-sfx');
  const modalBeats = document.getElementById('modal-beats');
  const modalTags = document.getElementById('modal-tags');
  const modalCloseBtn = document.getElementById('modal-close');
  const modalContactBtn = document.getElementById('modal-contact-btn');

  function openMissionModal(key) {
    const data = missionData[key];
    if (!data || !modalBackdrop) return;

    modalKicker.textContent = data.code;
    modalTitle.textContent = data.title;
    modalImg.src = data.image;
    modalImg.alt = `${data.title} comic panel`;
    modalSfx.textContent = data.sfx;
    modalSfx.style.color = data.sfxColor;

    modalBeats.innerHTML = data.beats
      .map(
        (b) => `
        <div class="modal-beat">
          <span class="modal-beat-num">${b.label}</span>
          <p class="modal-beat-text">${b.text}</p>
        </div>`
      )
      .join('');

    modalTags.innerHTML = data.tags
      .map((t) => `<span class="comic-tag">${t}</span>`)
      .join('');

    modalBackdrop.classList.add('open');
    modalBackdrop.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeMissionModal() {
    if (!modalBackdrop) return;
    modalBackdrop.classList.remove('open');
    modalBackdrop.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  document.querySelectorAll('[data-mission]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const key = btn.dataset.mission;
      spawnSFX('OPEN FILE!', e.clientX, e.clientY - 12, '#FFD43B');
      openMissionModal(key);
    });
  });

  if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeMissionModal);
  if (modalBackdrop) {
    modalBackdrop.addEventListener('click', (e) => {
      if (e.target === modalBackdrop) closeMissionModal();
    });
  }
  if (modalContactBtn) {
    modalContactBtn.addEventListener('click', () => {
      closeMissionModal();
      goToPageById('page-contact');
    });
  }

  /* Keyboard Shortcuts: Escape closes modal; Arrow keys flip pages in Flip Mode */
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalBackdrop && modalBackdrop.classList.contains('open')) {
      closeMissionModal();
      return;
    }
    if (!isFlipMode) return;
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.key === 'ArrowRight' && currentPageIndex < pages.length - 1) {
      updateActivePageUI(currentPageIndex + 1);
      smoothScrollTo(0, 420);
    } else if (e.key === 'ArrowLeft' && currentPageIndex > 0) {
      updateActivePageUI(currentPageIndex - 1);
      smoothScrollTo(0, 420);
    }
  });

  /* ------------------------------------------------------------------------
     CHAPTER 04: WORKING FORMSPREE CONTACT DISPATCH
  ------------------------------------------------------------------------ */
  const contactForm = document.getElementById('contact-form');
  const submitBtn = document.getElementById('submit-btn');
  const feedbackEl = document.getElementById('form-feedback');

  if (contactForm && submitBtn && feedbackEl) {
    contactForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      feedbackEl.className = 'form-feedback';
      feedbackEl.textContent = '';

      submitBtn.innerHTML = '<i class="fas fa-satellite-dish fa-spin"></i> TRANSMITTING...';
      submitBtn.disabled = true;

      try {
        const res = await fetch('https://formspree.io/f/xojpwgeb', {
          method: 'POST',
          headers: { Accept: 'application/json' },
          body: new FormData(this)
        });

        if (res.ok) {
          feedbackEl.className = 'form-feedback success';
          feedbackEl.textContent = '★ SIGNAL RECEIVED! Message sent — I will get back to you soon.';
          this.reset();
          const rect = submitBtn.getBoundingClientRect();
          spawnSFX('SENT!!', rect.left + rect.width / 2, rect.top - 10, '#00C875');
        } else {
          feedbackEl.className = 'form-feedback error';
          feedbackEl.textContent = '⚠ Transmission blocked — please try again or email yrisikesan26@email.com directly.';
        }
      } catch {
        feedbackEl.className = 'form-feedback error';
        feedbackEl.textContent = '⚠ Network static detected — please try again or reach out via email directly.';
      } finally {
        submitBtn.innerHTML = 'SEND MESSAGE &rarr;';
        submitBtn.disabled = false;
      }
    });
  }

  /* ------------------------------------------------------------------------
     INTERACTIVE 3D TILT & DEPTH PARALLAX ON COMIC PANELS
  ------------------------------------------------------------------------ */
  function init3DTilt() {
    const finePointer = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
    if (!finePointer || prefersReducedMotion) return;

    const tiltTargets = document.querySelectorAll(
      '.cover-story-panel, .cover-art-panel, .origin-hero-panel, .story-beat-panel, .dossier-panel, .power-card, .mission-spotlight, .mission-card, .signal-art-panel, .dispatch-panel, .availability-card'
    );

    tiltTargets.forEach((el) => {
      el.classList.add('tilt-3d');
      const maxTilt = el.classList.contains('power-card') ? 9 : 4.5;
      let targetRx = 0;
      let targetRy = 0;
      let curRx = 0;
      let curRy = 0;
      let rafId = null;
      let hovering = false;

      function animateTilt() {
        curRx += (targetRx - curRx) * 0.16;
        curRy += (targetRy - curRy) * 0.16;
        el.style.setProperty('--rx', `${curRx.toFixed(2)}deg`);
        el.style.setProperty('--ry', `${curRy.toFixed(2)}deg`);

        if (hovering || Math.abs(curRx) > 0.04 || Math.abs(curRy) > 0.04) {
          rafId = requestAnimationFrame(animateTilt);
        } else {
          el.classList.remove('is-tilting');
          el.style.removeProperty('--rx');
          el.style.removeProperty('--ry');
          el.style.removeProperty('--tz');
          rafId = null;
        }
      }

      el.addEventListener('mouseenter', () => {
        if (el.classList.contains('comic-reveal') && !el.classList.contains('in-view')) return;
        hovering = true;
        el.classList.add('is-tilting');
        el.style.setProperty('--tz', el.classList.contains('power-card') ? '14px' : '8px');
        if (!rafId) rafId = requestAnimationFrame(animateTilt);
      });

      el.addEventListener('mousemove', (e) => {
        if (!hovering) return;
        const rect = el.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        targetRy = (px - 0.5) * maxTilt * 2;
        targetRx = (0.5 - py) * maxTilt * 2;
        el.style.setProperty('--glare-x', `${(px * 100).toFixed(1)}%`);
        el.style.setProperty('--glare-y', `${(py * 100).toFixed(1)}%`);
      });

      el.addEventListener('mouseleave', () => {
        hovering = false;
        targetRx = 0;
        targetRy = 0;
        if (!rafId) rafId = requestAnimationFrame(animateTilt);
      });
    });
  }

  init3DTilt();

  /* Initial sync */
  scheduleScrollUpdate();
})();
