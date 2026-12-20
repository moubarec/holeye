import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';
import { setPhraseTranslations } from './app/core/i18n/translation.service';

// Load the UI phrase catalog in a separate chunk before the app renders.
import('./app/core/i18n/phrase-translations')
  .then(({ PHRASE_TRANSLATIONS }) => {
    setPhraseTranslations(PHRASE_TRANSLATIONS);
    return bootstrapApplication(AppComponent, appConfig);
  })
  .catch((error) => console.error(error));
