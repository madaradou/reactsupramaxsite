import { Fragment } from 'react'
import { useLanguage } from '../i18n/LanguageContext'

// Titre de page dont les mots montent l'un après l'autre (styles : index.css).
// En arabe le titre reste d'un seul bloc : découper une phrase qui mélange
// arabe et mots latins peut changer l'ordre des mots.
export default function SplitTitle({ text, className }) {
  const { lang } = useLanguage()

  if (lang === 'ar') return <h1 className={className}>{text}</h1>

  return (
    <h1 className={`${className} split-title`} aria-label={text}>
      {text.split(' ').map((word, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          <span className="split-title__word" aria-hidden="true">
            <span style={{ '--word': i }}>{word}</span>
          </span>
        </Fragment>
      ))}
    </h1>
  )
}
