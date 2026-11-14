import { t } from '@cijenko/core'
import { useApp } from '../state.tsx'

export default function About() {
  const { meta } = useApp()
  return (
    <article className="prose">
      <h1>{t.about}</h1>
      <p>
        Cijenko poredi redovne i akcijske cijene istog proizvoda (po barkodu) u više trgovinskih lanaca. Ne koristi letke ni procjene, nego zvanične cjenovnike
        koje trgovci moraju objavljivati.
      </p>
      <p>
        Trenutna verzija koristi otvorene podatke iz Srbije{meta && <> ({meta.chains.length} lanaca)</>}, gdje je objava cjenovnika obavezna od 1. septembra
        2026. Podaci se osvježavaju automatski svaki dan.
      </p>
      <p>Kada isti podaci postanu dostupni u Bosni i Hercegovini, aplikacija prelazi na njih bez izmjena u izgledu: mijenja se samo uvoz podataka.</p>
      <p className="muted small">{t.disclaimer}</p>
      <p className="small">
        Izvorni kod: <a href="https://github.com/ArminCoder/Cijenko">github.com/ArminCoder/Cijenko</a>
      </p>
    </article>
  )
}
