export type Language = "en" | "es" | "fr";

export const LANGUAGE_OPTIONS: Array<{ id: Language; label: string }> = [
  { id: "en", label: "English" },
  { id: "es", label: "Español" },
  { id: "fr", label: "Français" },
];

const en = {
  "home.play": "Play",
  "home.howToPlay": "How to play",
  "home.demoRun": "Demo run",
  "home.share": "Share Study Dash",
  "home.bestScore": "Best score",
  "home.leaderboard": "Leaderboard",
  "home.settings": "Settings",
  "home.demoNotes": "Try the demo notes",

  "settings.title": "Settings",
  "settings.sub": "Language and sound for the game",
  "settings.language": "Language",
  "settings.languageHint": "Used in menus and game text",
  "settings.music": "Music",
  "settings.musicHint": "Background tune",
  "settings.sfx": "Sound effects",
  "settings.sfxHint": "Jumps, stars, answers and crashes",
  "settings.foot": "Saved automatically on this device",

  "sound.turnOn": "Turn game sound on",
  "sound.turnOff": "Turn game sound off",
  "common.on": "On",
  "common.off": "Off",
  "common.close": "Close",
  "common.play": "Let's play",
  "common.done": "Done",

  "play.title": "Start a run",
  "play.sub": "Add your notes, pick a timer, then run and answer",
  "play.close": "Close start a run",
  "play.stepFile": "Add your study file",
  "play.dropTitle": "Drop a PDF or PPTX here",
  "play.dropHint": "or click to browse · max 20 MB",
  "play.fileReady": "File ready",
  "play.changeFile": "Click to choose a different file",
  "play.stepTimer": "Pick your timer",
  "difficulty.easy": "Easy",
  "difficulty.medium": "Medium",
  "difficulty.hard": "Hard",
  "play.perQuestion": "{s}s per question",
  "play.build": "Build my quiz",
  "play.note": "Questions come from your file. A harder timer means less thinking time.",
  "play.working": "Working…",
  "play.reading": "Reading your file…",
  "play.writing": "Writing questions…",
  "play.errType": "That file type is not supported. Choose a PDF or a PPTX file.",
  "play.errEmpty": "This file is empty. Choose another file.",
  "play.errLarge": "This file is larger than 20 MB. Choose a smaller file.",
  "play.errGeneric": "Something went wrong. Try another file.",
  "play.errWebgl": "I could not start the 3D game. Check that WebGL is enabled in your browser.",

  "how.title": "Three lanes, one right answer",
  "how.intro": "Your file becomes a quiz. Run down the lanes and answer questions to stay alive.",
  "how.item1Title": "Dodge the lanes",
  "how.item1Body": "Jump road barricades, slide under hazard gantries, and switch lanes to miss city buses and delivery trucks. Collect gold stars for combos and extra points.",
  "how.item2Title": "Pass the quiz",
  "how.item2Body": "Questions pop up as you run. Pick the right answer before the timer runs out. The screen flashes red when time is low. A wrong answer ends the run.",
  "how.item3Title": "Crash and revive",
  "how.item3Body": "A crash opens a rescue question. Answer it right to get back in the run with a short shield.",
  "how.move": "Move",
  "how.jump": "Jump",
  "how.slide": "Slide",
  "how.answer": "Answer",
  "how.touch": "On a touch screen, swipe to move and tap an answer",
  "how.done": "Let's run",

  "records.title": "Best run",
  "records.topScore": "Top score",
  "records.noteBest": "Your best score on this device. Keep running to beat it.",
  "records.noteEmpty": "Finish a run to set your first score",

  "leaderboard.title": "Leaderboard",
  "leaderboard.sub": "Your best runs on this device",
  "leaderboard.empty": "No runs yet. Play a quiz run to join the board.",
  "leaderboard.meta": "{distance} m · {correct}/{total} correct · {difficulty}",

  "toast.linkCopied": "Link copied. Share it with a study buddy.",
  "toast.copyLink": "Copy this page link from your browser to share.",
  "toast.shareFailed": "Could not share the link. Copy it from your browser.",
  "toast.demoFailed": "Could not load the demo notes. Choose a PDF or PPTX file instead.",
  "share.text": "Turn your notes into a fast quiz runner.",

  "hud.distance": "Distance",
  "hud.score": "Score",
  "hud.exit": "Exit",
  "hud.aiTitle": "Questions made by Gemini",
  "hud.localTitle": "Questions made from your file on this device",
  "controls.desktop": "← → change lane · ↑ jump · ↓ slide",
  "controls.touch": "Swipe ← → to change lane · swipe up to jump · swipe down to slide",

  "quiz.deathBubble": "You crashed! One right answer puts you back on the track.",
  "quiz.checkBubble": "Quick check! One right answer keeps the run alive.",
  "quiz.questionOf": "Question {n} of {total}",
  "quiz.timerLabel": "{difficulty} · {seconds}s",
  "quiz.timeLeft": "Time left",
  "quiz.timesUp": "Time's up!",
  "quiz.correct": "Correct!",
  "quiz.notQuite": "Not quite.",
  "quiz.backInRun": "You are back in the run.",
  "quiz.runOver": "The run is over.",
  "quiz.keepGoing": "Nice. Keep going.",

  "gameover.newBestKicker": "New best!",
  "gameover.runOverKicker": "Run over",
  "gameover.newBestTitle": "New best run!",
  "gameover.goodRun": "Good run!",
  "gameover.cleared": "You answered every question in the bank.",
  "gameover.tryAgain": "One wrong answer ends the run. Ready to try again?",
  "gameover.stars": "Stars",
  "gameover.score": "Score",
  "gameover.correct": "Correct answers",
  "gameover.best": "Best score",
  "gameover.again": "Run again",
  "gameover.newFile": "New file",

  "fx.keepGoing": "Keep going",
  "fx.greatPace": "Great pace",
  "fx.flyingNow": "Flying now",
  "fx.legendaryPace": "Legendary pace",
} as const;

export type TranslationKey = keyof typeof en;

const es: Record<TranslationKey, string> = {
  "home.play": "Jugar",
  "home.howToPlay": "Cómo jugar",
  "home.demoRun": "Prueba demo",
  "home.share": "Compartir Study Dash",
  "home.bestScore": "Mejor puntuación",
  "home.leaderboard": "Clasificación",
  "home.settings": "Ajustes",
  "home.demoNotes": "Probar los apuntes de demostración",

  "settings.title": "Ajustes",
  "settings.sub": "Idioma y sonido del juego",
  "settings.language": "Idioma",
  "settings.languageHint": "Se usa en los menús y en el juego",
  "settings.music": "Música",
  "settings.musicHint": "Música de fondo",
  "settings.sfx": "Efectos de sonido",
  "settings.sfxHint": "Saltos, estrellas, respuestas y choques",
  "settings.foot": "Se guarda automáticamente en este dispositivo",

  "sound.turnOn": "Activar el sonido del juego",
  "sound.turnOff": "Desactivar el sonido del juego",
  "common.on": "Sí",
  "common.off": "No",
  "common.close": "Cerrar",
  "common.play": "A jugar",
  "common.done": "Listo",

  "play.title": "Empezar partida",
  "play.sub": "Añade tus apuntes, elige un tiempo y luego corre, esquiva y responde",
  "play.close": "Cerrar inicio de partida",
  "play.stepFile": "Añade tu archivo de estudio",
  "play.dropTitle": "Suelta un PDF o PPTX aquí",
  "play.dropHint": "o haz clic para buscar · máx. 20 MB",
  "play.fileReady": "Archivo listo",
  "play.changeFile": "Haz clic para elegir otro archivo",
  "play.stepTimer": "Elige el tiempo",
  "difficulty.easy": "Fácil",
  "difficulty.medium": "Medio",
  "difficulty.hard": "Difícil",
  "play.perQuestion": "{s} s por pregunta",
  "play.build": "Crear mi quiz",
  "play.note": "Las preguntas salen de tu archivo. Menos tiempo significa pensar más rápido.",
  "play.working": "Trabajando…",
  "play.reading": "Leyendo tu archivo…",
  "play.writing": "Escribiendo preguntas…",
  "play.errType": "Ese tipo de archivo no es compatible. Elige un archivo PDF o PPTX.",
  "play.errEmpty": "Este archivo está vacío. Elige otro archivo.",
  "play.errLarge": "Este archivo supera los 20 MB. Elige un archivo más pequeño.",
  "play.errGeneric": "Algo salió mal. Prueba con otro archivo.",
  "play.errWebgl": "No pude iniciar el juego 3D. Comprueba que WebGL esté activado en tu navegador.",

  "how.title": "Tres carriles, una respuesta correcta",
  "how.intro": "Tu archivo se convierte en un quiz. Corre por los carriles y responde para seguir vivo.",
  "how.item1Title": "Esquiva en los carriles",
  "how.item1Body": "Salta barreras de carretera, deslízate bajo pórticos de peligro y cambia de carril para esquivar autobuses y camiones de reparto. Recoge estrellas doradas para combos y puntos extra.",
  "how.item2Title": "Supera el quiz",
  "how.item2Body": "Las preguntas aparecen mientras corres. Elige la respuesta correcta antes de que acabe el tiempo. La pantalla destella en rojo cuando queda poco tiempo. Una respuesta incorrecta termina la partida.",
  "how.item3Title": "Choca y revive",
  "how.item3Body": "Un choque abre una pregunta de rescate. Respóndela bien para volver con un escudo breve.",
  "how.move": "Mover",
  "how.jump": "Saltar",
  "how.slide": "Deslizarse",
  "how.answer": "Responder",
  "how.touch": "En pantalla táctil, desliza para moverte y toca una respuesta",
  "how.done": "A correr",

  "records.title": "Mejor partida",
  "records.topScore": "Mejor puntuación",
  "records.noteBest": "Tu mejor puntuación en este dispositivo. Sigue corriendo para superarla.",
  "records.noteEmpty": "Termina una partida para registrar tu primera puntuación",

  "leaderboard.title": "Clasificación",
  "leaderboard.sub": "Tus mejores partidas en este dispositivo",
  "leaderboard.empty": "Aún no hay partidas. Juega un quiz para entrar en la tabla.",
  "leaderboard.meta": "{distance} m · {correct}/{total} aciertos · {difficulty}",

  "toast.linkCopied": "Enlace copiado. Compártelo con un compañero de estudio.",
  "toast.copyLink": "Copia el enlace de esta página desde tu navegador para compartirlo.",
  "toast.shareFailed": "No se pudo compartir el enlace. Cópialo desde tu navegador.",
  "toast.demoFailed": "No se pudieron cargar los apuntes de demostración. Elige un archivo PDF o PPTX.",
  "share.text": "Convierte tus apuntes en un quiz rápido.",

  "hud.distance": "Distancia",
  "hud.score": "Puntuación",
  "hud.exit": "Salir",
  "hud.aiTitle": "Preguntas creadas por Gemini",
  "hud.localTitle": "Preguntas creadas desde tu archivo en este dispositivo",
  "controls.desktop": "← → cambiar carril · ↑ saltar · ↓ deslizarse",
  "controls.touch": "Desliza ← → para cambiar de carril · arriba para saltar · abajo para deslizarte",

  "quiz.deathBubble": "¡Chocaste! Una respuesta correcta te devuelve a la pista.",
  "quiz.checkBubble": "¡Comprobación rápida! Una respuesta correcta mantiene viva la partida.",
  "quiz.questionOf": "Pregunta {n} de {total}",
  "quiz.timerLabel": "{difficulty} · {seconds} s",
  "quiz.timeLeft": "Tiempo restante",
  "quiz.timesUp": "¡Se acabó el tiempo!",
  "quiz.correct": "¡Correcto!",
  "quiz.notQuite": "Casi.",
  "quiz.backInRun": "Vuelves a la partida.",
  "quiz.runOver": "La partida terminó.",
  "quiz.keepGoing": "Bien. Sigue así.",

  "gameover.newBestKicker": "¡Nuevo récord!",
  "gameover.runOverKicker": "Partida terminada",
  "gameover.newBestTitle": "¡Nueva mejor partida!",
  "gameover.goodRun": "¡Buena partida!",
  "gameover.cleared": "Respondiste todas las preguntas disponibles.",
  "gameover.tryAgain": "Una respuesta incorrecta termina la partida. ¿Listo para intentarlo de nuevo?",
  "gameover.stars": "Estrellas",
  "gameover.score": "Puntuación",
  "gameover.correct": "Respuestas correctas",
  "gameover.best": "Mejor puntuación",
  "gameover.again": "Jugar otra vez",
  "gameover.newFile": "Nuevo archivo",

  "fx.keepGoing": "Sigue así",
  "fx.greatPace": "Buen ritmo",
  "fx.flyingNow": "Volando",
  "fx.legendaryPace": "Ritmo legendario",
};

const fr: Record<TranslationKey, string> = {
  "home.play": "Jouer",
  "home.howToPlay": "Comment jouer",
  "home.demoRun": "Démo",
  "home.share": "Partager Study Dash",
  "home.bestScore": "Meilleur score",
  "home.leaderboard": "Classement",
  "home.settings": "Paramètres",
  "home.demoNotes": "Essayer les notes de démo",

  "settings.title": "Paramètres",
  "settings.sub": "Langue et son du jeu",
  "settings.language": "Langue",
  "settings.languageHint": "Utilisée pour les menus et le jeu",
  "settings.music": "Musique",
  "settings.musicHint": "Musique de fond",
  "settings.sfx": "Effets sonores",
  "settings.sfxHint": "Sauts, étoiles, réponses et collisions",
  "settings.foot": "Enregistré automatiquement sur cet appareil",

  "sound.turnOn": "Activer le son du jeu",
  "sound.turnOff": "Désactiver le son du jeu",
  "common.on": "Oui",
  "common.off": "Non",
  "common.close": "Fermer",
  "common.play": "Jouons",
  "common.done": "Terminé",

  "play.title": "Commencer",
  "play.sub": "Ajoutez vos notes, choisissez un chrono, puis courez, esquivez et répondez",
  "play.close": "Fermer le démarrage",
  "play.stepFile": "Ajoutez votre fichier d'étude",
  "play.dropTitle": "Déposez un PDF ou PPTX ici",
  "play.dropHint": "ou cliquez pour parcourir · max 20 Mo",
  "play.fileReady": "Fichier prêt",
  "play.changeFile": "Cliquez pour choisir un autre fichier",
  "play.stepTimer": "Choisissez le chrono",
  "difficulty.easy": "Facile",
  "difficulty.medium": "Moyen",
  "difficulty.hard": "Difficile",
  "play.perQuestion": "{s} s par question",
  "play.build": "Créer mon quiz",
  "play.note": "Les questions viennent de votre fichier. Un chrono plus court laisse moins de temps pour réfléchir.",
  "play.working": "En cours…",
  "play.reading": "Lecture du fichier…",
  "play.writing": "Rédaction des questions…",
  "play.errType": "Ce type de fichier n'est pas pris en charge. Choisissez un PDF ou un PPTX.",
  "play.errEmpty": "Ce fichier est vide. Choisissez un autre fichier.",
  "play.errLarge": "Ce fichier dépasse 20 Mo. Choisissez un fichier plus petit.",
  "play.errGeneric": "Une erreur s'est produite. Essayez un autre fichier.",
  "play.errWebgl": "Impossible de lancer le jeu 3D. Vérifiez que WebGL est activé dans votre navigateur.",

  "how.title": "Trois couloirs, une bonne réponse",
  "how.intro": "Votre fichier devient un quiz. Courez dans les couloirs et répondez pour rester en vie.",
  "how.item1Title": "Évitez les obstacles",
  "how.item1Body": "Sautez les barrières de route, glissez sous les portiques de danger et changez de couloir pour éviter les bus et les camions de livraison. Ramassez des étoiles dorées pour des combos et des points bonus.",
  "how.item2Title": "Réussissez le quiz",
  "how.item2Body": "Des questions apparaissent pendant votre course. Choisissez la bonne réponse avant la fin du chrono. L'écran clignote en rouge quand le temps manque. Une mauvaise réponse met fin à la partie.",
  "how.item3Title": "Collision et seconde chance",
  "how.item3Body": "Une collision ouvre une question de secours. Répondez juste pour revenir avec un bref bouclier.",
  "how.move": "Bouger",
  "how.jump": "Sauter",
  "how.slide": "Glisser",
  "how.answer": "Répondre",
  "how.touch": "Sur écran tactile, glissez pour bouger et touchez une réponse",
  "how.done": "C'est parti",

  "records.title": "Meilleure partie",
  "records.topScore": "Meilleur score",
  "records.noteBest": "Votre meilleur score sur cet appareil. Continuez pour le battre.",
  "records.noteEmpty": "Terminez une partie pour enregistrer votre premier score",

  "leaderboard.title": "Classement",
  "leaderboard.sub": "Vos meilleures parties sur cet appareil",
  "leaderboard.empty": "Aucune partie. Jouez un quiz pour entrer au classement.",
  "leaderboard.meta": "{distance} m · {correct}/{total} justes · {difficulty}",

  "toast.linkCopied": "Lien copié. Partagez-le avec un camarade de révision.",
  "toast.copyLink": "Copiez le lien de cette page depuis votre navigateur pour le partager.",
  "toast.shareFailed": "Impossible de partager le lien. Copiez-le depuis votre navigateur.",
  "toast.demoFailed": "Impossible de charger la démo. Choisissez plutôt un fichier PDF ou PPTX.",
  "share.text": "Transformez vos notes en un quiz rapide.",

  "hud.distance": "Distance",
  "hud.score": "Score",
  "hud.exit": "Quitter",
  "hud.aiTitle": "Questions créées par Gemini",
  "hud.localTitle": "Questions créées à partir de votre fichier sur cet appareil",
  "controls.desktop": "← → changer de couloir · ↑ sauter · ↓ glisser",
  "controls.touch": "Glissez ← → pour changer de couloir · vers le haut pour sauter · vers le bas pour glisser",

  "quiz.deathBubble": "Vous avez heurté un obstacle ! Une bonne réponse vous remet en piste.",
  "quiz.checkBubble": "Vérification rapide ! Une bonne réponse maintient la partie en vie.",
  "quiz.questionOf": "Question {n} sur {total}",
  "quiz.timerLabel": "{difficulty} · {seconds} s",
  "quiz.timeLeft": "Temps restant",
  "quiz.timesUp": "Temps écoulé !",
  "quiz.correct": "Correct !",
  "quiz.notQuite": "Pas tout à fait.",
  "quiz.backInRun": "Vous reprenez la course.",
  "quiz.runOver": "La partie est terminée.",
  "quiz.keepGoing": "Bien. Continuez.",

  "gameover.newBestKicker": "Nouveau record !",
  "gameover.runOverKicker": "Partie terminée",
  "gameover.newBestTitle": "Nouvelle meilleure partie !",
  "gameover.goodRun": "Belle partie !",
  "gameover.cleared": "Vous avez répondu à toutes les questions.",
  "gameover.tryAgain": "Une mauvaise réponse met fin à la partie. Prêt à réessayer ?",
  "gameover.stars": "Étoiles",
  "gameover.score": "Score",
  "gameover.correct": "Bonnes réponses",
  "gameover.best": "Meilleur score",
  "gameover.again": "Rejouer",
  "gameover.newFile": "Nouveau fichier",

  "fx.keepGoing": "Continuez",
  "fx.greatPace": "Bon rythme",
  "fx.flyingNow": "En feu",
  "fx.legendaryPace": "Rythme légendaire",
};

const messages: Record<Language, Record<TranslationKey, string>> = { en, es, fr };

let activeLanguage: Language = "en";

export function localeForLanguage(language: Language): string {
  if (language === "es") return "es-ES";
  if (language === "fr") return "fr-FR";
  return "en-US";
}

export function setActiveLanguage(language: Language): void {
  activeLanguage = language;
  document.documentElement.lang = language;
}

export function t(key: TranslationKey, vars?: Record<string, string | number>): string {
  let text = messages[activeLanguage][key] ?? en[key];
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replace(`{${name}}`, String(value));
    }
  }
  return text;
}

function applyNodeText(node: HTMLElement): void {
  const key = node.dataset.i18n as TranslationKey | undefined;
  if (!key) return;
  let vars: Record<string, string | number> | undefined;
  if (node.dataset.i18nArgs) {
    try {
      vars = JSON.parse(node.dataset.i18nArgs) as Record<string, string | number>;
    } catch {
      vars = undefined;
    }
  }
  node.textContent = t(key, vars);
}

export function applyTranslations(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>("[data-i18n]").forEach(applyNodeText);
  root.querySelectorAll<HTMLElement>("[data-i18n-aria]").forEach((node) => {
    const key = node.dataset.i18nAria as TranslationKey | undefined;
    if (key) node.setAttribute("aria-label", t(key));
  });
  root.querySelectorAll<HTMLElement>("[data-i18n-title]").forEach((node) => {
    const key = node.dataset.i18nTitle as TranslationKey | undefined;
    if (key) node.title = t(key);
  });
}
