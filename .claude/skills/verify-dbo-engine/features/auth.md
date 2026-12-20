# Register and log in

A visitor creates an account with a login and password on `/play`, then logs in and lands on the character roster (`Wybór postaci`).

## Sub-features

- `auth-register` creates an account after accepting the terms.
- `auth-login` opens the roster for valid credentials.
- `auth-logout` returns to the login form.

## How to get to it (user POV)

- Open `http://127.0.0.1:3100/` (redirects to `/play`) and use the `Logowanie` / `Rejestracja` tabs.

## Driving it with the built-in browser

Preconditions:

- `doctor.sh` exits 0; the login you pick (`verify_<topic>`) does not exist yet.

- **Open register.** Click `button "Rejestracja"` (`#tabRegister`). The form gains `Powtórz hasło...` (`#confirm`), e-mail (`#email`, optional) and the terms checkbox (`#terms`); the submit reads `Utwórz konto`.
- **Register.** `form_input` `#username` = `verify_<topic>`, `#password` and `#confirm` = `verify-local-pass-1`, `#terms` = true; click `button "Utwórz konto"` (`#submitButton`). `#message` reads `Konto utworzone. Teraz się zaloguj.` and the form is back on `Logowanie`.
- **Log in.** `form_input` `#password` again (it was cleared; `#username` is kept); click `button "Zaloguj"`. The roster appears: heading `Wybór postaci`, counter `Liczba aktywnych postaci 0/5`, buttons `Konto`, `Wyloguj`, `Pomoc`, `+ Nowa postać`.
- **Proof.** Screenshot of the register message and of the roster; `psql -c "SELECT login, created_at FROM accounts WHERE login='verify_<topic>'"`.
- **Log out.** Click `button "Wyloguj"` (`#logout`). The login form returns.

## Gotchas

- Registration does not log in by itself.
- Login pattern `[A-Za-z0-9_]{3,32}`, password at least 8 characters; the browser blocks submit otherwise (no server call).
- Without `#terms` the server answers 400 `terms_required` (`src/auth/http.mjs`).
