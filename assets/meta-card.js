export function renderMetaCard({ name, label, placement, summary, facts = [], date, dateLabel, art, link, weapon, arrow }, escape) {
  const tag = link ? 'a' : 'div';
  return `<${tag} class="v2-tile v2-meta-tile v2-top-meta v2-weapon-split tone-gold${art ? '' : ' v2-sourced-text'}"${link ?
    ` href="${escape(link)}" data-intel-weapon="${escape(weapon)}"` : ''}>
    <div class="meta-tile-copy">
      <div class="v2-meta-card-label">${placement ? `<span class="v2-meta-rank">${escape(placement)}</span>` : ''}
        <span class="v2-tile-label">${escape(label)}</span></div>
      <h2>${escape(name)}</h2>${summary ? `<p>${escape(summary)}</p>` : ''}
      <div class="v2-tile-facts">${facts.filter(Boolean).map(fact => `<span>${escape(fact)}</span>`).join('')}
        ${date ? `<time datetime="${escape(date)}">${escape(dateLabel)}</time>` : ''}</div>
    </div>
    ${art || ''}${arrow || ''}</${tag}>`;
}
