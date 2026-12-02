import { describe, expect, it } from 'vitest'
import { query } from '../lib/api'
import { authorsOf, formatDate, formatMoney, memberStatus } from '../lib/format'

// Espace insécable fine utilisée par Intl pour les milliers en français
const nbsp = (s: string) => s.replace(/[  ]/g, ' ')

describe('mise en forme française', () => {
  it('formate les montants en MAD', () => {
    expect(nbsp(formatMoney(1234.5))).toBe('1 234,50 MAD')
    expect(nbsp(formatMoney('20'))).toBe('20,00 MAD')
    expect(nbsp(formatMoney(null))).toBe('0,00 MAD')
  })

  it('formate les dates au format JJ/MM/AAAA', () => {
    expect(formatDate('2026-11-30')).toBe('30/11/2026')
    expect(formatDate(null)).toBe('—')
  })

  it("calcule le statut d'un adhérent", () => {
    expect(memberStatus({ status: 'actif', is_valid: true }).label).toBe('Actif')
    expect(memberStatus({ status: 'actif', is_valid: false }).label).toBe('Expiré')
    expect(memberStatus({ status: 'suspendu', is_valid: false }).label).toBe('Suspendu')
  })

  it('liste les auteurs', () => {
    expect(authorsOf({ authors: [{ name: 'Andrew Hunt' }, { name: 'David Thomas' }] })).toBe('Andrew Hunt, David Thomas')
    expect(authorsOf({})).toBe('Auteur inconnu')
  })

  it('construit une chaîne de requête sans les valeurs vides', () => {
    expect(query({ q: 'camus', page: 2, category: '', available: false, x: null })).toBe('?q=camus&page=2')
    expect(query({})).toBe('')
  })
})
