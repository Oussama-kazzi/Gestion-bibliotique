import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { BookCover } from '../components/BookCover'
import { Button } from '../components/ui/Button'
import { Badge, ErrorState } from '../components/ui/Feedback'
import { Input } from '../components/ui/Form'
import { ConfirmProvider, useConfirm } from '../components/ui/Modal'
import { DataTable, Pagination } from '../components/ui/Table'

describe('composants UI', () => {
  it('Button désactivé pendant le chargement', () => {
    render(<Button loading>Enregistrer</Button>)
    const button = screen.getByRole('button', { name: 'Enregistrer' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
  })

  it("Input relie le libellé et le message d'erreur (accessibilité)", () => {
    render(<Input label="Adresse e-mail" error="Le champ adresse e-mail est obligatoire." />)
    const input = screen.getByLabelText('Adresse e-mail')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('Le champ adresse e-mail est obligatoire.')
  })

  it('Badge affiche son contenu', () => {
    render(<Badge tone="danger">En retard</Badge>)
    expect(screen.getByText('En retard')).toBeInTheDocument()
  })

  it("ErrorState propose de réessayer", async () => {
    const retry = vi.fn()
    render(<ErrorState message="Serveur indisponible" onRetry={retry} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Serveur indisponible')
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(retry).toHaveBeenCalledOnce()
  })

  it('DataTable affiche les lignes puis un état vide', () => {
    const columns = [{ header: 'Titre', cell: (r: { id: number; t: string }) => r.t }]
    const { rerender } = render(<DataTable rowKey={(r) => r.id} rows={[{ id: 1, t: 'Dune' }]} columns={columns} />)
    expect(screen.getByRole('cell', { name: 'Dune' })).toBeInTheDocument()
    rerender(<DataTable rowKey={(r) => r.id} rows={[]} columns={columns} empty={{ title: 'Aucun livre' }} />)
    expect(screen.getByText('Aucun livre')).toBeInTheDocument()
  })

  it('Pagination appelle onChange avec la page suivante', async () => {
    const onChange = vi.fn()
    render(<Pagination page={{ current_page: 1, last_page: 3, total: 30, from: 1, to: 10 }} onChange={onChange} />)
    expect(screen.getByRole('button', { name: /Précédent/ })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: /Suivant/ }))
    expect(onChange).toHaveBeenCalledWith(2)
  })

  it('BookCover génère une couverture quand il n\'y a pas d\'image', () => {
    render(<BookCover book={{ title: 'Livre sans ISBN', isbn: 'ANC-000001', cover_url: null, authors: [{ name: 'Inconnu' }] }} />)
    expect(screen.getByRole('img', { name: 'Couverture de « Livre sans ISBN »' })).toHaveTextContent('Livre sans ISBN')
  })
})

function DeleteButton({ onDone }: { onDone: (r: unknown) => void }) {
  const confirm = useConfirm()
  return <button onClick={async () => onDone(await confirm({ title: 'Annuler la pénalité', message: 'Sûr ?', requireReason: 'Motif' }))}>Supprimer</button>
}

describe('boîte de confirmation', () => {
  it('exige un motif avant de confirmer', async () => {
    const onDone = vi.fn()
    render(<MemoryRouter><ConfirmProvider><DeleteButton onDone={onDone} /></ConfirmProvider></MemoryRouter>)
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer' }))
    const dialog = await screen.findByRole('dialog', { name: 'Annuler la pénalité' })
    const confirmButton = screen.getByRole('button', { name: 'Confirmer' })
    expect(confirmButton).toBeDisabled()
    await userEvent.type(screen.getByLabelText(/Motif/), 'Retard justifié')
    expect(confirmButton).toBeEnabled()
    await userEvent.click(confirmButton)
    await waitFor(() => expect(onDone).toHaveBeenCalledWith({ reason: 'Retard justifié' }))
    expect(dialog).not.toBeInTheDocument()
  })

  it('Échap ferme la fenêtre et annule', async () => {
    const onDone = vi.fn()
    render(<MemoryRouter><ConfirmProvider><DeleteButton onDone={onDone} /></ConfirmProvider></MemoryRouter>)
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer' }))
    await screen.findByRole('dialog')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(false))
  })
})
