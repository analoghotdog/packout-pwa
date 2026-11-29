function ChecklistItems({ items }) {
  return (
    <ul className="print-checklist-items">
      {items.map((item) => (
        <li key={item.id} className="print-checklist-item">
          <span className="print-checklist-box" aria-hidden="true" />
          <span>
            <span className="print-checklist-name">{item.name}</span>
            {item.note ? <span className="print-checklist-note">{item.note}</span> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

function ContainerSection({ section, level = 1 }) {
  const Heading = level === 1 ? 'h2' : 'h3';
  return (
    <section className={`print-checklist-section print-checklist-level-${level}`}>
      <Heading>
        {section.icon ? <span aria-hidden="true">{section.icon} </span> : null}
        {section.name}
      </Heading>
      {section.items.length ? <ChecklistItems items={section.items} /> : null}
      {section.children.map((child) => (
        <ContainerSection key={child.id} section={child} level={Math.min(level + 1, 3)} />
      ))}
    </section>
  );
}

export default function ChecklistPrintView({ checklist, title, tripName, printedAt }) {
  if (!checklist) return null;
  return (
    <article className="print-checklist" aria-hidden="true">
      <header className="print-checklist-header">
        <h1>{title}</h1>
        <p>{tripName} · Printed {printedAt}</p>
        <p>{checklist.count} {checklist.count === 1 ? 'item' : 'items'}</p>
      </header>

      {checklist.sections.map((section) => (
        <ContainerSection key={section.id} section={section} />
      ))}

      {checklist.unassigned.length ? (
        <section className="print-checklist-section">
          <h2>Unassigned</h2>
          <ChecklistItems items={checklist.unassigned} />
        </section>
      ) : null}

      {checklist.count === 0 ? <p>No items in this checklist.</p> : null}
    </article>
  );
}
