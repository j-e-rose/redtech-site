'use strict';
document.documentElement.classList.remove('no-js');

// The full portfolio, case details, contact links, and FAQs work without JavaScript.
const $ = id => document.getElementById(id);
const header = document.querySelector('.site-header');
const menuToggle = document.querySelector('.menu-toggle');
const menu = $('site-nav');
const mobileQuery = window.matchMedia('(max-width: 920px)');

function setMenu(open, returnFocus = false) {
  menu.classList.toggle('open', open);
  header.classList.toggle('menu-open', open);
  document.body.classList.toggle('locked', open);
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  menuToggle.querySelector('.menu-label').textContent = open ? 'Close' : 'Menu';
  if (returnFocus) menuToggle.focus();
  updateActionBar();
}
const menuIsOpen = () => menuToggle.getAttribute('aria-expanded') === 'true';

menuToggle.addEventListener('click', () => setMenu(!menuIsOpen()));
menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menuIsOpen()) setMenu(false, true);
});
document.addEventListener('focusin', event => {
  if (menuIsOpen() && !event.target.closest('.site-header')) setMenu(false);
});
mobileQuery.addEventListener('change', () => setMenu(false));

const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 8);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// User-controlled previews: no autoplay, timers, or motion required to read the hero.
const featuredProjects = [
  { name: 'Ember', id: 'ember', image: 'ember-home-v2', alt: 'Ember home screen with the animated Ember flame mascot perched above the chat bar, a greeting, and suggested questions', phone: true, category: 'AI · Institutional intelligence', status: 'In beta', outcome: 'Ask a question.\nGet a verified answer.', proof: 'Voice and text, on any device' },
  { name: 'Ember Feedback', id: 'ember-feedback', image: 'ember-feedback-review', alt: 'Ember Feedback review screen with a student paper, highlighted evidence, and a drafted grade', category: 'AI · Feedback & grading', status: 'In beta', outcome: 'A first pass, ready\nwhen the instructor is.', proof: '250+ assignments connected in beta' },
  { name: 'Faculty Flow', id: 'faculty-flow', image: 'facultyflow', alt: 'Faculty Flow credentialing dashboard', category: 'AI · Faculty credentialing', status: 'In production', outcome: 'From credentials\nto a clear decision.', proof: 'Supporting 400+ faculty' },
];
const featureButtons = [...document.querySelectorAll('[data-feature]')];
document.querySelector('.stage-tabs').hidden = false;
featureButtons.forEach(button => {
  button.addEventListener('click', () => {
    const project = featuredProjects[Number(button.dataset.feature)];
    const devices = $('hero-window');
    const image = $('hero-image');
    devices.classList.add('swapping');
    image.addEventListener('load', () => devices.classList.remove('swapping'), { once: true });
    image.addEventListener('error', () => devices.classList.remove('swapping'), { once: true });
    image.src = `img/${project.image}.webp`;
    image.alt = project.alt;
    if (image.complete) devices.classList.remove('swapping');
    $('hero-phone').hidden = !project.phone;
    $('hero-project-name').textContent = project.name;
    $('hero-category').textContent = project.category;
    $('hero-outcome').textContent = project.outcome;
    $('hero-proof').textContent = project.proof;
    $('hero-window-label').textContent = project.name;
    const status = $('hero-status');
    status.textContent = project.status;
    if (project.status === 'In production') status.dataset.state = 'live'; else delete status.dataset.state;
    ['hero-window', 'hero-project-link'].forEach(id => {
      const link = $(id);
      link.href = `#case-${project.id}`;
      link.setAttribute('aria-label', `Explore ${project.name}`);
    });
    featureButtons.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
    $('feature-status').textContent = `Featured project: ${project.name}`;
  });
});

const projects = [...document.querySelectorAll('.project')];
const filterButtons = [...document.querySelectorAll('[data-filter]')];
document.querySelector('.work-toolbar').hidden = false;

function filterProjects(category) {
  let count = 0;
  projects.forEach(project => {
    project.hidden = category !== 'all' && !project.dataset.category.split(' ').includes(category);
    if (!project.hidden) { count++; project.classList.remove('pre'); }
  });
  filterButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === category)));
  document.querySelector('.filter-count').textContent = category === 'all' ? `Showing all ${projects.length} projects` : `Showing ${count} of ${projects.length} projects`;
  // The swipe prompt only makes sense while the phone row holds more than one card.
  const row = document.querySelector('.project-grid');
  document.querySelector('.swipe-hint').hidden = row.querySelectorAll('.project:not([hidden])').length < 2;
  row.scrollLeft = 0;
}
filterButtons.forEach(button => button.addEventListener('click', () => filterProjects(button.dataset.filter)));

// Preserve existing case-study URLs, including when a category has hidden a case.
function revealLinkedProject(hash, scroll = false) {
  let id;
  try { id = decodeURIComponent(hash.slice(1)); } catch { return; }
  const target = id ? $(id) : null;
  if (!target?.classList.contains('project')) return;
  if (target.hidden) filterProjects('all');
  target.classList.remove('pre');
  target.querySelector('details').open = true;
  if (scroll) target.scrollIntoView({ block: 'start', behavior: 'instant' });
}
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', () => revealLinkedProject(link.hash));
});
window.addEventListener('hashchange', () => revealLinkedProject(location.hash, true));
revealLinkedProject(location.hash, true);

// Native modal supplies focus containment, Escape, and accessible dialog semantics.
const dialog = document.querySelector('.preview-dialog');
let previewOpener;
if (typeof dialog.showModal === 'function') {
  document.querySelectorAll('[data-preview]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      previewOpener = link;
      $('preview-title').textContent = `${link.dataset.preview} — project preview`;
      const image = $('preview-image');
      image.src = link.href;
      image.alt = `${link.dataset.preview}, full-size portfolio screenshot`;
      dialog.showModal();
      dialog.scrollTop = 0;
      dialog.scrollLeft = 0;
      document.body.classList.add('locked');
    });
  });
  dialog.querySelector('.preview-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    const rect = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close();
  });
  dialog.addEventListener('close', () => {
    document.body.classList.remove('locked');
    previewOpener?.focus({ preventScroll: true });
  });
}

const navLinks = [...menu.querySelectorAll('a[href^="#"]')];
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if ('IntersectionObserver' in window) {
  const sectionObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      navLinks.forEach(link => {
        if (link.hash === `#${entry.target.id}`) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-15% 0px -70% 0px', threshold: 0 });
  // Observe the hero and unlisted sections too, so a previous link does not
  // remain highlighted after scrolling outside its section.
  document.querySelectorAll('main > section').forEach(section => sectionObserver.observe(section));

  // Content is visible by default. Only blocks still below the fold when the
  // script runs are faded in, so nothing flashes and nothing depends on this.
  if (!reduceMotion) {
    const revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.remove('pre');
        revealObserver.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    document.querySelectorAll('.reveal').forEach(block => {
      if (block.getBoundingClientRect().top < window.innerHeight) return;
      block.classList.add('pre');
      revealObserver.observe(block);
    });
  }
}

// Phones get the two contact routes within thumb reach once the hero has scrolled
// away. The bar steps aside for the menu, the contact section, and the footer.
const actionBar = document.querySelector('.action-bar');
const barState = { pastHero: false, nearContact: false };
function updateActionBar() {
  if (!actionBar) return;
  actionBar.classList.toggle('show', barState.pastHero && !barState.nearContact && !menuIsOpen());
}
if ('IntersectionObserver' in window) {
  actionBar.hidden = false;
  document.body.classList.add('has-bar');
  new IntersectionObserver(([entry]) => {
    barState.pastHero = !entry.isIntersecting && entry.boundingClientRect.top < 0;
    updateActionBar();
  }).observe(document.querySelector('.hero-actions'));
  const near = new Set();
  const contactObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => { if (entry.isIntersecting) near.add(entry.target); else near.delete(entry.target); });
    barState.nearContact = near.size > 0;
    updateActionBar();
  });
  [$('contact'), document.querySelector('.footer')].forEach(block => contactObserver.observe(block));
}

$('year').textContent = new Date().getFullYear();
document.querySelectorAll('[data-track]').forEach(link => {
  link.addEventListener('click', () => {
    if (typeof window.gtag === 'function') {
      const eventName = link.getAttribute('href').startsWith('#') ? 'explore_click' : 'contact_click';
      window.gtag('event', eventName, { placement: link.dataset.track });
    }
  });
});

// Each route pairs a visitor's challenge with a concrete example from the portfolio.
const challengeRoutes = {
  workflows: {
    title: 'Less chasing.\nMore moving forward.',
    description: 'Bring the people, documents, and decisions into one workflow, with automation for the repetitive parts and people in control of the important ones.',
    output: 'Where work gets stuck, who needs to act, and which steps can happen automatically.',
    project: 'Ember Feedback', id: 'ember-feedback', detail: 'A first pass at feedback, ready for review', cta: 'Let’s untangle your workflow',
  },
  data: {
    title: 'A shared picture.\nA more confident decision.',
    description: 'Connect scattered reports and data sources into a clear view of what is happening, with the context your team needs to decide what comes next.',
    output: 'The decisions you need to make, the evidence behind them, and the data you can trust.',
    project: 'Ember', id: 'ember', detail: 'Plain-language questions, verified answers', cta: 'Let’s make your data useful',
  },
  platform: {
    title: 'A system that fits\nthe way you work.',
    description: 'Shape a platform around your team’s real responsibilities, with connected records and handoffs that make sense to the people using it.',
    output: 'What to keep, what to connect, and where a custom experience would make the biggest difference.',
    project: 'Network Partner Hub', id: 'network', detail: 'Relationships and agreements, connected', cta: 'Let’s shape your platform',
  },
  strategy: {
    title: 'A big ambition.\nA practical next step.',
    description: 'Turn an open question into a shared direction for technology or learning, grounded in your mission, your people, and the resources you actually have.',
    output: 'The outcome that matters, the constraints to work within, and a first step worth taking.',
    project: 'LiFT Assessment', id: 'lift', detail: 'A ten-year vision made visible', cta: 'Let’s find a way forward',
  },
};
const challengeChoices = document.querySelector('.challenge-choices');
challengeChoices.hidden = false;
challengeChoices.addEventListener('change', event => {
  const route = challengeRoutes[event.target.value];
  if (!route) return;
  $('finder-title').textContent = route.title;
  $('finder-description').textContent = route.description;
  $('finder-output').textContent = route.output;
  $('finder-case').href = `#case-${route.id}`;
  $('finder-case-name').textContent = route.project;
  $('finder-case-detail').textContent = route.detail;
  $('finder-cta').textContent = route.cta;
  $('finder-contact').dataset.interest = event.target.value;
  $('finder-status').textContent = `${route.title.replace('\n', ' ')} See ${route.project} for a related example.`;
});

// Briefs stay in page memory. Only the visitor's email app sends the message.
const briefForm = $('brief-form');
const briefReview = $('brief-review');
const briefInterest = $('brief-interest');
const briefStage = $('brief-stage');
const briefChallenge = $('brief-challenge');
const briefContext = $('brief-context');
const briefText = $('brief-text');
const briefStatus = $('brief-status');
let relatedProject = '';
let briefEmailUrl = 'mailto:justin.edw.rose@gmail.com';
document.querySelector('.brief-builder').hidden = false;

function editBrief(focus = false) {
  briefForm.hidden = false;
  briefReview.hidden = true;
  briefStatus.textContent = '';
  if (focus) briefChallenge.focus();
}

function setProjectContext(name = '') {
  relatedProject = name;
  briefContext.hidden = !name;
  briefContext.querySelector('span').textContent = name ? `Inspired by ${name}` : '';
}

document.querySelectorAll('[data-interest], [data-engagement]').forEach(link => {
  link.href = '#brief-form';
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    editBrief();
    if (link.dataset.interest) briefInterest.value = link.dataset.interest;
    if (link.dataset.engagement) briefStage.value = link.dataset.engagement;
    setProjectContext(link.dataset.project);
    // The jump to #brief-form clears focus, so place it once the browser has moved.
    setTimeout(() => briefInterest.focus({ preventScroll: true }), 0);
  });
});
$('clear-context').addEventListener('click', () => {
  setProjectContext();
  briefInterest.focus();
});
briefInterest.addEventListener('change', () => setProjectContext());
briefChallenge.addEventListener('input', () => {
  briefChallenge.setCustomValidity('');
  $('brief-count').textContent = `${briefChallenge.value.length} / 600`;
});
briefForm.addEventListener('submit', event => {
  event.preventDefault();
  const challenge = briefChallenge.value.trim();
  if (!challenge) {
    briefChallenge.setCustomValidity('Add a sentence about what you would like to improve.');
    briefChallenge.reportValidity();
    return;
  }
  const topic = briefInterest.selectedOptions[0].textContent;
  const stage = briefStage.selectedOptions[0].textContent;
  const lines = [
    'Hi Justin,', '', 'I’d like to explore a project with REDTech.', '',
    `Focus: ${topic}`, `Starting point: ${stage}`,
    ...(relatedProject ? [`Portfolio reference: ${relatedProject}`] : []),
    '', 'What we’d like to improve:', challenge, '', 'Let’s talk about a useful next step.',
  ];
  const text = lines.join('\n');
  briefText.value = text;
  briefEmailUrl = `mailto:justin.edw.rose@gmail.com?subject=${encodeURIComponent(`REDTech project — ${topic}`)}&body=${encodeURIComponent(text)}`;
  briefForm.hidden = true;
  briefReview.hidden = false;
  briefStatus.textContent = '';
  $('brief-review-title').focus({ preventScroll: true });
  $('brief-review-title').scrollIntoView({ block: 'start', behavior: 'instant' });
});
// Keep the generated message out of link attributes, where automatic outbound
// analytics could collect it. Opening the email draft remains a visitor action.
$('brief-email').addEventListener('click', event => {
  event.preventDefault();
  window.location.assign(briefEmailUrl);
});
$('edit-brief').addEventListener('click', () => editBrief(true));
$('copy-brief').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(briefText.value);
    briefStatus.textContent = 'Brief copied. Paste it into an email to Justin.';
  } catch {
    briefText.focus();
    briefText.select();
    briefStatus.textContent = 'Your brief is selected. Use your device’s Copy command, then paste it into your email.';
  }
});
