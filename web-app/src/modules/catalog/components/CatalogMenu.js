import { useId } from "react";
import styles from "./CatalogMenu.module.css";

// Menus déroulants sur petit écran, boutons (`children`) au-delà.
// Le choix se fait en CSS : aucun décalage au premier affichage.
export default function CatalogMenu({ menus, children }) {
  return (
    <>
      <div className={styles.compact}>
        {menus.map(menu => <CatalogSelect key={menu.label} {...menu} />)}
      </div>
      <div className={styles.wide}>{children}</div>
    </>
  );
}

function CatalogSelect({ label, value, options, onChange }) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.control}>
        <select id={id} value={value} onChange={event => onChange(event.target.value)}>
          {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        <span aria-hidden="true" className="material-icons-round">expand_more</span>
      </div>
    </div>
  );
}
