// i18n.js: a few languages for the fixed menu text (buttons, headings). Pick one in Settings.
// Honest limits: only text that never changes is translated (menus, panel titles). Messages that the game builds while you play,
// the help text and the notes inside panels stay in English. Translators are welcome: add a language to LANGS below.
// Needs: util.js (store). Runs once at start, so changing the language reloads the page.
const LANG_KEY = 'tetris-lang';
const LANGS = {
  en: { name: 'English' },
  es: { name: 'Español', t: {
    'Marathon': 'Maratón', 'Hard': 'Difícil', 'Survival': 'Supervivencia', 'Daily': 'Diario', 'Weekly': 'Semanal',
    'Cheese race': 'Carrera de queso', 'Invisible': 'Invisible', 'Flip': 'Volteo', 'Zen': 'Zen', 'Puzzle': 'Rompecabezas', 'Trainer': 'Entrenador',
    '2 Players': '2 jugadores', 'vs Computer': 'contra la máquina', 'Custom': 'Personalizado', 'Settings': 'Ajustes', 'Stats': 'Estadísticas', 'Replays': 'Repeticiones',
    'Campaign': 'Campaña', 'Tournaments': 'Torneos', 'Backup': 'Copia de seguridad', 'My theme': 'Mi tema', 'Pause': 'Pausa', 'Paused': 'En pausa', 'Resume': 'Continuar', 'Restart': 'Reiniciar',
    'Play again (R)': 'Jugar otra vez (R)', 'Close': 'Cerrar', 'Done': 'Hecho', 'Save': 'Guardar', 'Reset': 'Restablecer', 'Reset to defaults': 'Valores por defecto', 'Export': 'Exportar', 'Import': 'Importar',
    'Easy': 'Fácil', 'Medium': 'Medio', 'Modern': 'Moderno', 'Classic': 'Clásico', 'Online 2P': '2 en línea', 'Online scores': 'Marcadores en línea', 'Race my best': 'Competir con mi mejor',
    'How to play': 'Cómo jugar', 'How to play (H)': 'Cómo jugar (H)', 'HOW TO PLAY': 'CÓMO JUGAR', 'Start playing': 'Empezar a jugar', 'Share result': 'Compartir resultado', 'Share replay link': 'Compartir repetición',
    'Save replay': 'Guardar repetición', 'Play': 'Jugar', 'Exit replay (R)': 'Salir de la repetición (R)', 'Custom rules': 'Reglas personalizadas', 'Puzzle maker': 'Creador de puzles', 'High contrast': 'Alto contraste',
    '2P options': 'Opciones 2J', '2 Player options': 'Opciones de 2 jugadores', 'Online 2 players': '2 jugadores en línea', 'Host a game': 'Crear partida', 'Join a game': 'Unirse a partida', 'Language': 'Idioma',
  } },
  fr: { name: 'Français', t: {
    'Marathon': 'Marathon', 'Hard': 'Difficile', 'Survival': 'Survie', 'Daily': 'Quotidien', 'Weekly': 'Hebdo', 'Cheese race': 'Course au fromage', 'Invisible': 'Invisible', 'Flip': 'Retournement',
    'Zen': 'Zen', 'Puzzle': 'Casse-tête', 'Trainer': 'Entraîneur', '2 Players': '2 joueurs', 'vs Computer': 'contre l’ordinateur', 'Custom': 'Perso', 'Settings': 'Réglages', 'Stats': 'Statistiques',
    'Replays': 'Rediffusions', 'Campaign': 'Campagne', 'Tournaments': 'Tournois', 'Backup': 'Sauvegarde', 'My theme': 'Mon thème', 'Pause': 'Pause', 'Paused': 'En pause', 'Resume': 'Reprendre',
    'Restart': 'Recommencer', 'Play again (R)': 'Rejouer (R)', 'Close': 'Fermer', 'Done': 'Terminé', 'Save': 'Enregistrer', 'Reset': 'Réinitialiser', 'Reset to defaults': 'Valeurs par défaut',
    'Export': 'Exporter', 'Import': 'Importer', 'Easy': 'Facile', 'Medium': 'Moyen', 'Modern': 'Moderne', 'Classic': 'Classique', 'Online 2P': '2 en ligne', 'Online scores': 'Scores en ligne',
    'Race my best': 'Défier mon record', 'How to play': 'Comment jouer', 'How to play (H)': 'Comment jouer (H)', 'HOW TO PLAY': 'COMMENT JOUER', 'Start playing': 'Commencer', 'Share result': 'Partager le résultat',
    'Share replay link': 'Partager la rediffusion', 'Save replay': 'Garder la rediffusion', 'Play': 'Jouer', 'Exit replay (R)': 'Quitter la rediffusion (R)', 'Custom rules': 'Règles perso',
    'Puzzle maker': 'Créateur de casse-têtes', 'High contrast': 'Contraste élevé', '2P options': 'Options 2J', '2 Player options': 'Options 2 joueurs', 'Online 2 players': '2 joueurs en ligne',
    'Host a game': 'Créer une partie', 'Join a game': 'Rejoindre', 'Language': 'Langue',
  } },
  de: { name: 'Deutsch', t: {
    'Marathon': 'Marathon', 'Hard': 'Schwer', 'Survival': 'Überleben', 'Daily': 'Täglich', 'Weekly': 'Wöchentlich', 'Cheese race': 'Käse-Rennen', 'Invisible': 'Unsichtbar', 'Flip': 'Kopfüber',
    'Zen': 'Zen', 'Puzzle': 'Rätsel', 'Trainer': 'Trainer', '2 Players': '2 Spieler', 'vs Computer': 'gegen Computer', 'Custom': 'Eigene', 'Settings': 'Einstellungen', 'Stats': 'Statistik',
    'Replays': 'Wiederholungen', 'Campaign': 'Kampagne', 'Tournaments': 'Turniere', 'Backup': 'Sicherung', 'My theme': 'Mein Design', 'Pause': 'Pause', 'Paused': 'Pausiert', 'Resume': 'Weiter',
    'Restart': 'Neustart', 'Play again (R)': 'Nochmal (R)', 'Close': 'Schließen', 'Done': 'Fertig', 'Save': 'Speichern', 'Reset': 'Zurücksetzen', 'Reset to defaults': 'Standard',
    'Export': 'Exportieren', 'Import': 'Importieren', 'Easy': 'Leicht', 'Medium': 'Mittel', 'Modern': 'Modern', 'Classic': 'Klassisch', 'Online 2P': 'Online 2', 'Online scores': 'Online-Bestenliste',
    'Race my best': 'Gegen meinen Rekord', 'How to play': 'Spielanleitung', 'How to play (H)': 'Spielanleitung (H)', 'HOW TO PLAY': 'SPIELANLEITUNG', 'Start playing': 'Los geht’s', 'Share result': 'Ergebnis teilen',
    'Share replay link': 'Wiederholung teilen', 'Save replay': 'Wiederholung speichern', 'Play': 'Weiter', 'Exit replay (R)': 'Wiederholung beenden (R)', 'Custom rules': 'Eigene Regeln',
    'Puzzle maker': 'Rätsel-Editor', 'High contrast': 'Hoher Kontrast', '2P options': '2S-Optionen', '2 Player options': '2-Spieler-Optionen', 'Online 2 players': '2 Spieler online',
    'Host a game': 'Spiel hosten', 'Join a game': 'Beitreten', 'Language': 'Sprache',
  } },
};
function cleanLang(l) { return typeof l === 'string' && Object.prototype.hasOwnProperty.call(LANGS, l) ? l : 'en'; }
function currentLang() { return cleanLang(store.get(LANG_KEY)); }
// Translate every text node on the page whose whole text is a known phrase. Returns how many were changed.
function translatePage(root, lang) {
  const t = LANGS[cleanLang(lang)].t;
  if (!t) return 0;
  let n = 0;
  const walk = (node) => {
    if (node.nodeType === 3) {
      const s = node.nodeValue, key = s.trim();
      if (key && Object.prototype.hasOwnProperty.call(t, key)) { node.nodeValue = s.replace(key, t[key]); n++; }
    } else if (node.childNodes && node.nodeName !== 'SCRIPT' && node.nodeName !== 'STYLE') Array.from(node.childNodes).forEach(walk);
  };
  walk(root);
  return n;
}
function bindLang() {
  const sel = $('setLang');
  Object.keys(LANGS).forEach((k) => { const o = el('option', '', LANGS[k].name); o.value = k; sel.appendChild(o); });
  sel.value = currentLang();
  sel.addEventListener('change', () => { store.set(LANG_KEY, cleanLang(sel.value)); try { location.reload(); } catch (e) { /* ignore */ } });
  const l = currentLang();
  if (l !== 'en') { translatePage(document.body, l); if (document.documentElement) document.documentElement.lang = l; }
}
