import { HashRouter, NavLink, Route, Routes } from 'react-router-dom'
import { t } from '@cijenko/core'
import { longDate } from './lib/format.ts'
import About from './pages/About.tsx'
import Basket from './pages/Basket.tsx'
import Chains from './pages/Chains.tsx'
import Home from './pages/Home.tsx'
import Product from './pages/Product.tsx'
import Scanner from './pages/Scanner.tsx'
import Search from './pages/Search.tsx'
import { AppProvider, useApp } from './state.tsx'

function Shell() {
  const { basket, meta, error } = useApp()
  const count = basket.reduce((s, x) => s + x.qty, 0)
  return (
    <>
      <header className="top">
        <div className="wrap top-inner">
          <NavLink to="/" className="logo" aria-label={t.home}>
            <span className="logo-mark">C</span>
            {t.appName}
          </NavLink>
          <nav className="nav">
            <NavLink to="/skener">{t.scan}</NavLink>
            <NavLink to="/trgovine">{t.chains}</NavLink>
            <NavLink to="/korpa" className="nav-basket">
              {t.basket}
              {count > 0 && <span className="badge">{count}</span>}
            </NavLink>
          </nav>
        </div>
      </header>
      <main className="wrap">
        {error && <p className="notice error">{t.loadError}</p>}
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/trazi" element={<Search />} />
          <Route path="/p/:bc" element={<Product />} />
          <Route path="/korpa" element={<Basket />} />
          <Route path="/trgovine" element={<Chains />} />
          <Route path="/skener" element={<Scanner />} />
          <Route path="/o-projektu" element={<About />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      <footer className="wrap footer">
        <p>{t.disclaimer}</p>
        <p>
          {meta && (
            <>
              {t.updated} {longDate(meta.updatedAt)} · <a href={meta.source.url}>{meta.source.name}</a> ·{' '}
            </>
          )}
          <NavLink to="/o-projektu">{t.about}</NavLink>
        </p>
      </footer>
    </>
  )
}

export default function App() {
  return (
    <HashRouter>
      <AppProvider>
        <Shell />
      </AppProvider>
    </HashRouter>
  )
}
