const status = document.getElementById('playStartup');

try {
 await import('/play.mjs');
 document.getElementById('login').hidden = false;
 status.hidden = true;
} catch (error) {
 document.getElementById('auth').hidden = false;
 status.textContent = 'Nie udało się uruchomić gry. Odśwież stronę, aby spróbować ponownie.';
 console.error('DBOidle startup failed', error);
}
