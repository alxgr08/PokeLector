import { version } from "../../package.json";

export function Footer() {
  return <footer className="site-footer">
    <p><strong>PokeLector</strong> <span className="muted">· v{version}</span></p>
    <p>PokeLector es un proyecto independiente creado por fans y no está afiliado a los titulares de Pokémon. Pokémon y sus elementos asociados pertenecen a sus respectivos titulares.</p>
  </footer>;
}
