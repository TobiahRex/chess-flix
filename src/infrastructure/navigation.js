const views = {
  '#decisions': 'decisions',
  '#archive': 'archive',
  '#study-tools': 'import',
  '#import': 'import',
  '#notation': 'notation',
};

export function readView() {
  return views[window.location.hash] || 'study';
}

export function listenView(notify) {
  const onHashChange = () => {
    notify(readView());
    window.scrollTo(0, 0);
  };
  window.addEventListener('hashchange', onHashChange);
  return () => window.removeEventListener('hashchange', onHashChange);
}

export function goToStudy() {
  window.location.hash = 'study';
}
