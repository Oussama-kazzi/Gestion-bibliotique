"""Génère les deux diagrammes UML de Dar Lektab en SVG 16:9 (1920 x 1080), mise en page à la main.
Usage : python gen_uml.py <dossier de sortie>"""
import io
import math
import os
import sys
from html import escape

OUT = sys.argv[1]
W, H = 1920, 1080
FONT = "Arial, Helvetica, 'Liberation Sans', sans-serif"
INK = '#1E2A25'
GREEN = '#183D32'
GREEN2 = '#2E6B57'
LINE = '#56665F'
MUTED = '#5B6B64'
PKG_FILL = '#F4F8F6'
PKG_STROKE = '#A9C2B7'


def tw(text, size, bold=False):
    """Largeur approximative d'un texte en Arial."""
    w = 0
    for c in text:
        if c in 'il.,:;\'!|()[]{} ':
            w += 0.30
        elif c in 'mwMW@':
            w += 0.85
        elif c.isupper() or c in '«»':
            w += 0.68
        else:
            w += 0.54
    return w * size * (1.07 if bold else 1)


class Svg:
    def __init__(self, title, desc):
        self.parts = []
        self.defs = []
        self.title, self.desc = title, desc

    def add(self, s):
        self.parts.append(s)

    def text(self, x, y, s, size=16, weight='normal', fill=INK, anchor='start', style='normal'):
        self.add(f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" font-weight="{weight}" font-style="{style}" '
                 f'fill="{fill}" text-anchor="{anchor}">{escape(s)}</text>')

    def save(self, path):
        with io.open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" '
                    f'font-family="{FONT}" role="img" aria-labelledby="t d">\n')
            f.write(f'<title id="t">{escape(self.title)}</title>\n<desc id="d">{escape(self.desc)}</desc>\n')
            f.write('<defs>\n' + '\n'.join(self.defs) + '\n</defs>\n')
            f.write(f'<rect width="{W}" height="{H}" fill="#FFFFFF"/>\n')
            f.write('\n'.join(self.parts))
            f.write('\n</svg>\n')


def markers(svg):
    svg.defs += [
        # flèche ouverte (include / extend / dépendance)
        f'<marker id="open" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="12" markerHeight="12" orient="auto-start-reverse" markerUnits="userSpaceOnUse">'
        f'<path d="M1,1 L11,6 L1,11" fill="none" stroke="{LINE}" stroke-width="1.6"/></marker>',
        # triangle creux (généralisation)
        f'<marker id="gen" viewBox="0 0 20 20" refX="19" refY="10" markerWidth="20" markerHeight="20" orient="auto-start-reverse" markerUnits="userSpaceOnUse">'
        f'<path d="M1,1 L19,10 L1,19 Z" fill="#FFFFFF" stroke="{GREEN}" stroke-width="1.6"/></marker>',
        # losange plein (composition), placé au début du chemin
        f'<marker id="comp" viewBox="0 0 24 14" refX="23" refY="7" markerWidth="24" markerHeight="14" orient="auto-start-reverse" markerUnits="userSpaceOnUse">'
        f'<path d="M1,7 L12,1 L23,7 L12,13 Z" fill="{GREEN}" stroke="{GREEN}" stroke-width="1.2"/></marker>',
    ]


# ============================================================ cas d'utilisation
def ellipse_edge(cx, cy, a, b, tx, ty):
    """Point du bord de l'ellipse (cx, cy, a, b) dans la direction de (tx, ty)."""
    dx, dy = tx - cx, ty - cy
    t = 1 / math.sqrt((dx / a) ** 2 + (dy / b) ** 2)
    return cx + dx * t, cy + dy * t


def use_case_diagram():
    svg = Svg("Diagramme de cas d'utilisation — Dar Lektab",
              "Acteurs : visiteur, adhérent, bibliothécaire, administrateur et planificateur ; cas d'utilisation groupés par domaine.")
    markers(svg)
    UC = {}
    FS = 16

    def uc(key, cx, cy, label, minw=0):
        lines = label.split('\n')
        w = max(max(tw(l, FS) for l in lines) + 44, minw)
        h = 40 if len(lines) == 1 else 56
        if isinstance(cx, str):  # 'L245' : bord gauche aligné ; 'R1668' : bord droit aligné
            edge = float(cx[1:])
            cx = edge + w / 2 if cx[0] == 'L' else edge - w / 2
        UC[key] = (cx, cy, w / 2, h / 2)

    def actor(x, y, name, stereo=None):
        c = GREEN
        svg.add(f'<g stroke="{c}" stroke-width="2.4" fill="none" stroke-linecap="round">'
                f'<circle cx="{x}" cy="{y - 40}" r="13" fill="#DCEAE3"/>'
                f'<line x1="{x}" y1="{y - 27}" x2="{x}" y2="{y + 8}"/>'
                f'<line x1="{x - 22}" y1="{y - 14}" x2="{x + 22}" y2="{y - 14}"/>'
                f'<line x1="{x}" y1="{y + 8}" x2="{x - 17}" y2="{y + 36}"/>'
                f'<line x1="{x}" y1="{y + 8}" x2="{x + 17}" y2="{y + 36}"/></g>')
        svg.text(x, y + 60, name, 18, 'bold', GREEN, 'middle')
        if stereo:
            svg.text(x, y + 80, stereo, 14, 'normal', MUTED, 'middle')

    def package(x, y, w, h, name):
        tab = tw(name, 15, True) + 22
        svg.add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{PKG_FILL}" stroke="{PKG_STROKE}" stroke-width="1.5"/>')
        svg.add(f'<path d="M{x + 10},{y} h{tab - 10} v26 h-{tab} v-16 a10,10 0 0 1 10,-10 Z" fill="#E3EEE9" stroke="{PKG_STROKE}" stroke-width="1.5"/>')
        svg.text(x + 11, y + 19, name, 15, 'bold', GREEN2)

    def draw_ucs():
        for key, (cx, cy, a, b) in UC.items():
            svg.add(f'<ellipse cx="{cx}" cy="{cy}" rx="{a:.1f}" ry="{b}" fill="#FFFFFF" stroke="{GREEN2}" stroke-width="1.6"/>')
            lines = LABELS[key].split('\n')
            y0 = cy + 5.5 - (len(lines) - 1) * 9.5
            for i, l in enumerate(lines):
                svg.text(cx, y0 + i * 19, l, FS, 'normal', INK, 'middle')

    def link(actor_xy, key, side):
        ax, ay = actor_xy
        sx = ax + (26 if side == 'L' else -26)
        sy = ay - 12
        cx, cy, a, b = UC[key]
        # extrémité de l'ellipse du côté de l'acteur : les colonnes étant alignées de ce côté,
        # aucune ligne ne traverse un autre cas d'utilisation
        ex, ey = (cx - a, cy) if side == 'L' else (cx + a, cy)
        svg.add(f'<line x1="{sx:.1f}" y1="{sy:.1f}" x2="{ex:.1f}" y2="{ey:.1f}" stroke="{LINE}" stroke-width="1.5"/>')

    def dep(src, dst, label, lab_dx=0, lab_dy=-8):
        """include/extend : flèche pointillée de src vers dst."""
        sx, sy, sa, sb = UC[src]
        dx, dy, da, db = UC[dst]
        x1, y1 = ellipse_edge(sx, sy, sa, sb, dx, dy)
        x2, y2 = ellipse_edge(dx, dy, da, db, sx, sy)
        svg.add(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{LINE}" stroke-width="1.5" '
                f'stroke-dasharray="7 5" marker-end="url(#open)"/>')
        mx, my = (x1 + x2) / 2 + lab_dx, (y1 + y2) / 2 + lab_dy
        for i, l in enumerate(label.split('\n')):
            svg.text(mx, my + i * 16, l, 14, 'normal', MUTED, 'middle', 'italic')

    LABELS = {}

    def U(key, cx, cy, label, minw=0):
        LABELS[key] = label
        uc(key, cx, cy, label, minw)

    # ---------------- géométrie
    SX0, SY0, SX1, SY1 = 205, 6, 1712, 1070
    C1X, C1W = 225, 372                # colonne de gauche
    MX, MW = 625, 1067                 # zone centrale + droite
    HELP = 858                         # centre des cas secondaires
    PRIM = 1446                        # centre des cas principaux (côté droit)

    # système
    svg.add(f'<rect x="{SX0}" y="{SY0}" width="{SX1 - SX0}" height="{SY1 - SY0}" rx="16" fill="#FFFFFF" stroke="{GREEN}" stroke-width="2.4"/>')
    svg.text(SX0 + 24, SY0 + 29, 'Système Dar Lektab', 22, 'bold', GREEN)

    package(C1X, 50, C1W, 175, 'Tâches automatiques')
    package(C1X, 243, C1W, 305, 'Accès et catalogue')
    package(C1X, 566, C1W, 300, 'Espace adhérent')
    package(MX, 50, MW, 396, 'Administration')
    package(MX, 464, MW, 402, 'Circulation')
    package(MX, 884, 512, 176, 'Commun adhérent / personnel')

    L1, R1 = 'L247', 'R1668'
    U('AUTO1', L1, 112, 'Marquer les retards\net envoyer les rappels')
    U('AUTO2', L1, 180, 'Expirer les réservations\nnon retirées')

    U('CAT', L1, 300, 'Rechercher et consulter\nles livres')
    U('INS', L1, 365, "S'inscrire", 200)
    U('CON', L1, 425, 'Se connecter', 200)
    U('MDP', 'L290', 500, 'Réinitialiser son mot de passe')

    U('SUI', L1, 625, 'Suivre ses emprunts\net ses pénalités')
    U('FAV', L1, 692, 'Gérer ses favoris', 250)
    U('CAR', L1, 755, "Présenter sa carte d'adhérent", 0)
    U('ANR', L1, 820, 'Annuler une réservation', 250)

    U('LIV', R1, 112, 'Gérer les livres et les exemplaires')
    U('REF', R1, 168, 'Gérer auteurs, catégories et éditeurs')
    U('PERS', R1, 224, 'Gérer le personnel')
    U('CONF', R1, 280, 'Configurer la bibliothèque (règles, logo)')
    U('ANP', R1, 336, 'Annuler une pénalité')
    U('JOU', R1, 392, "Consulter le journal d'activité")
    U('IMP', HELP, 112, 'Importer des livres (CSV)')

    U('EMP', R1, 520, 'Enregistrer un emprunt')
    U('RET', R1, 574, 'Enregistrer un retour')
    U('PER', R1, 628, 'Déclarer un exemplaire perdu')
    U('VAL', R1, 682, 'Valider ou annuler une réservation')
    U('ENC', R1, 736, 'Encaisser une pénalité')
    U('ADH', R1, 790, 'Gérer les adhérents (inscrire, renouveler, suspendre)')
    U('RAP', R1, 844, 'Consulter et exporter les rapports')
    U('ELI', HELP, 520, "Vérifier l'éligibilité de l'adhérent")
    U('PEN', HELP, 601, 'Appliquer une pénalité', 250)
    U('REC', HELP, 736, 'Imprimer un reçu', 250)

    U('PRO', 881, 934, 'Gérer son profil et ses notifications')
    U('RES', 881, 983, 'Réserver un livre', 300)
    U('PROL', 881, 1032, 'Prolonger un emprunt', 300)
    # ajuster les hauteurs de la bande (cas sur une ligne, plus serrés)
    for k in ('PRO', 'RES', 'PROL'):
        cx, cy, a, b = UC[k]
        UC[k] = (cx, cy, a, 18)

    # ---------------- acteurs
    V, A, S = (92, 395), (92, 975), (92, 140)
    AD, B = (1820, 265), (1820, 905)

    # liens acteurs -> cas (dessinés avant les ellipses)
    for k in ('CAT', 'INS', 'CON'):
        link(V, k, 'L')
    for k in ('SUI', 'FAV', 'CAR', 'ANR', 'PRO', 'RES', 'PROL'):
        link(A, k, 'L')
    for k in ('AUTO1', 'AUTO2'):
        link(S, k, 'L')
    for k in ('LIV', 'REF', 'PERS', 'CONF', 'ANP', 'JOU'):
        link(AD, k, 'R')
    for k in ('EMP', 'RET', 'PER', 'VAL', 'ENC', 'ADH', 'RAP', 'PRO', 'RES', 'PROL'):
        link(B, k, 'R')

    # généralisations (enfant -> parent)
    svg.add(f'<line x1="{A[0]}" y1="{A[1] - 56}" x2="{V[0]}" y2="{V[1] + 70}" stroke="{GREEN}" stroke-width="1.8" marker-end="url(#gen)"/>')
    svg.add(f'<line x1="{AD[0]}" y1="{AD[1] + 70}" x2="{B[0]}" y2="{B[1] - 58}" stroke="{GREEN}" stroke-width="1.8" marker-end="url(#gen)"/>')

    # include / extend
    dep('EMP', 'ELI', '«include»')
    dep('PER', 'PEN', '«include»', 0, 22)
    dep('PEN', 'RET', '«extend» (si retard)', 0, -10)
    dep('REC', 'ENC', '«extend»')
    dep('IMP', 'LIV', '«extend»')
    dep('MDP', 'CON', '«extend»', 54, 8)

    draw_ucs()
    actor(*V, 'Visiteur')
    actor(*A, 'Adhérent')
    actor(*S, 'Planificateur', '«système»')
    actor(*AD, 'Administrateur')
    actor(*B, 'Bibliothécaire')

    svg.save(os.path.join(OUT, 'cas-utilisation.svg'))


# ============================================================ classes
def class_diagram():
    svg = Svg('Diagramme de classes — Dar Lektab',
              "Classes du domaine (modèles Laravel), attributs principaux, méthodes, associations, compositions et multiplicités.")
    markers(svg)
    FS, LH = 15, 20.5
    BOX = {}
    links, boxes, labels = [], [], []

    def klass(key, x, y, w, name, attrs, methods=(), enum=False):
        head = 34 if not enum else 50
        h = head + 8 + len(attrs) * LH + (8 + len(methods) * LH if methods else 0) + 6
        BOX[key] = (x, y, w, h)
        fill_head = '#F3EEE2' if enum else '#E3EEE9'
        stroke = '#9C8455' if enum else GREEN2
        out = [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="#FFFFFF" stroke="{stroke}" stroke-width="1.6"/>',
               f'<path d="M{x},{y + head} V{y + 8} a8,8 0 0 1 8,-8 H{x + w - 8} a8,8 0 0 1 8,8 V{y + head} Z" fill="{fill_head}" stroke="{stroke}" stroke-width="1.6"/>']

        def t(xx, yy, s, size, weight='normal', fill=INK, anchor='start', style='normal'):
            out.append(f'<text x="{xx:.1f}" y="{yy:.1f}" font-size="{size}" font-weight="{weight}" font-style="{style}" '
                       f'fill="{fill}" text-anchor="{anchor}">{escape(s)}</text>')
        if enum:
            t(x + w / 2, y + 19, '«énumération»', 13, 'normal', MUTED, 'middle', 'italic')
            t(x + w / 2, y + 40, name, 16.5, 'bold', '#6B5530', 'middle')
        else:
            t(x + w / 2, y + 23, name, 17.5, 'bold', GREEN, 'middle')
        yy = y + head + 8
        for a in attrs:
            t(x + 11, yy + 14.5, a, FS)
            yy += LH
        if methods:
            out.append(f'<line x1="{x}" y1="{yy + 3}" x2="{x + w}" y2="{yy + 3}" stroke="{stroke}" stroke-width="1.2"/>')
            yy += 8
            for m in methods:
                static = m.startswith('$')
                m = m.lstrip('$')
                t(x + 11, yy + 14.5, m, FS)
                if static:  # membre de classe : souligné (convention UML)
                    out.append(f'<line x1="{x + 11}" y1="{yy + 17.5}" x2="{x + 11 + tw(m, FS) * 0.93}" y2="{yy + 17.5}" stroke="{INK}" stroke-width="1"/>')
                yy += LH
        boxes.extend(out)

    def P(key, where, t=0.5):
        x, y, w, h = BOX[key]
        return {'top': (x + w * t, y), 'bottom': (x + w * t, y + h),
                'left': (x, y + h * t), 'right': (x + w, y + h * t)}[where]

    def lab(x, y, s, anchor='middle', kind='name'):
        if kind == 'name':
            labels.append(f'<text x="{x:.1f}" y="{y:.1f}" font-size="14" font-style="italic" fill="{MUTED}" text-anchor="{anchor}">{escape(s)}</text>')
        else:  # multiplicité
            labels.append(f'<text x="{x:.1f}" y="{y:.1f}" font-size="15" font-weight="bold" fill="{GREEN2}" text-anchor="{anchor}">{escape(s)}</text>')

    def path(points, comp=False):
        d = 'M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in points)
        mk = ' marker-start="url(#comp)"' if comp else ''
        links.append(f'<path d="{d}" fill="none" stroke="{LINE}" stroke-width="1.7"{mk}/>')

    # ---------------- grille : 6 colonnes de largeurs différentes
    widths = [286, 268, 262, 242, 238, 176]
    gap = (W - 40 - sum(widths)) / 5
    X = []
    x = 20
    for w_ in widths:
        X.append(x)
        x += w_ + gap
    R1, R2, R3 = 22, 272, 590
    CW = dict(enumerate(widths))

    # rangée 1
    klass('ROLE', X[0], R1, CW[0], 'Rôle', ['nom : Texte', 'libellé : Texte'], ['$idPour(nom) : Entier'])
    klass('ABO', X[1], R1, CW[1], 'Abonnement', ['type : Texte', 'début : Date', 'fin : Date', 'montant : Décimal'])
    klass('RESA', X[3], R1, CW[3], 'Réservation', ['dateRéservation : DateHeure', 'dateDisponibilité : DateHeure',
                                                  'dateLimiteRetrait : DateHeure', 'statut : StatutRéservation'])
    # rangée 2 (chaîne principale)
    klass('USER', X[0], R2, CW[0], 'Utilisateur', ['nom : Texte', 'email : Texte', 'téléphone : Texte', '- motDePasse : Texte',
                                                  'estActif : Booléen', 'notificationsEmail : Booléen'],
          ['aLeRôle(rôles) : Booléen', 'estPersonnel() : Booléen'])
    klass('MEM', X[1], R2, CW[1], 'Adhérent', ['numéroAdhérent : Texte', 'prénom : Texte', 'nom : Texte', 'dateInscription : Date',
                                              'dateExpiration : Date', 'statut : StatutAdhérent'],
          ['nomComplet() : Texte', 'estValide() : Booléen', 'pénalitésImpayées() : Décimal'])
    klass('LOAN', X[2], R2, CW[2], 'Emprunt', ['dateEmprunt : DateHeure', 'dateÉchéance : Date', 'dateRetour : DateHeure',
                                              'statut : StatutEmprunt', 'tauxPénalitéJour : Décimal', 'nbProlongations : Entier'],
          ['estOuvert() : Booléen', 'joursDeRetard() : Entier', 'pénalitéEstimée() : Décimal'])
    klass('COPY', X[3], R2, CW[3], 'Exemplaire', ['numéroInventaire : Texte', 'codeBarres : Texte', 'état : Texte',
                                                 'dateAcquisition : Date', 'statut : StatutExemplaire'])
    klass('BOOK', X[4], R2, CW[4], 'Livre', ['titre : Texte', 'isbn : Texte', 'langue : Texte', 'datePublication : Date',
                                            'pages : Entier', 'emplacement : Texte', 'estArchivé : Booléen'],
          ['urlCouverture() : Texte'])
    klass('AUT', X[5], R2 - 34, CW[5], 'Auteur', ['nom : Texte', 'biographie : Texte'])
    klass('CAT', X[5], R2 + 82, CW[5], 'Catégorie', ['nom : Texte', 'description : Texte'])
    klass('PUB', X[5], R2 + 198, CW[5], 'Éditeur', ['nom : Texte', 'pays : Texte'])
    # rangée 3
    klass('LOG', X[0], R3, CW[0], 'JournalActivité', ['action : Texte', 'description : Texte', 'adresseIP : Texte'],
          ['$enregistrer(action, description, sujet)'])
    klass('PAY', X[1], R3, CW[1], 'Paiement', ['montant : Décimal', 'méthode : Texte', 'référence : Texte', 'datePaiement : DateHeure'])
    klass('PEN', X[2], R3, CW[2], 'Pénalité', ['type : Texte', 'joursDeRetard : Entier', 'montant : Décimal', 'montantPayé : Décimal',
                                              'statut : StatutPénalité'], ['montantRestant() : Décimal'])
    klass('EXT', X[3], R3, CW[3], 'Prolongation', ['ancienneÉchéance : Date', 'nouvelleÉchéance : Date', 'statut : Texte', 'motif : Texte'])

    # énumérations (valeurs réelles des colonnes « status » de la base)
    EY, EW = 832, 214
    eg = (W - 40 - 5 * EW - 230) / 4
    ex = [20 + i * (EW + eg) for i in range(5)]
    klass('E1', ex[0], EY, EW, 'StatutAdhérent', ['actif', 'suspendu'], enum=True)
    klass('E2', ex[1], EY, EW, 'StatutExemplaire', ['disponible', 'emprunte', 'reserve', 'maintenance', 'perdu', 'archive'], enum=True)
    klass('E3', ex[2], EY, EW, 'StatutEmprunt', ['en_cours', 'en_retard', 'retourne', 'perdu'], enum=True)
    klass('E4', ex[3], EY, EW, 'StatutRéservation', ['en_attente', 'confirmee', 'disponible', 'annulee', 'expiree', 'terminee'], enum=True)
    klass('E5', ex[4], EY, EW, 'StatutPénalité', ['impayee', 'partielle', 'payee', 'annulee'], enum=True)

    def horiz(k1, k2, t1, m1, m2, name, comp=False):
        """Lien horizontal entre deux boîtes voisines (k1 à gauche, k2 à droite), à la hauteur t1 de k1."""
        a = P(k1, 'right', t1)
        b = (BOX[k2][0], a[1])
        path([a, b] if not comp else [b, a], comp)
        lab(a[0] + 6, a[1] - 7, m1, 'start', 'm')
        lab(b[0] - (30 if comp else 6), b[1] - 9, m2, 'end', 'm')  # à côté du losange s'il y en a un
        if name:
            lab((a[0] + b[0]) / 2, a[1] + 19, name)

    def vert(k1, k2, t1, m1, m2, name, comp=False, name_side='left'):
        """Lien vertical : k1 au-dessus de k2."""
        a = P(k1, 'bottom', t1)
        b = (a[0], BOX[k2][1])
        path([a, b] if not comp else [b, a], comp)
        lab(a[0] + 8, a[1] + 19, m1, 'start', 'm')
        lab(b[0] + 8, b[1] - 8, m2, 'start', 'm')
        if name:
            mx = a[0] - 9 if name_side == 'left' else a[0] + 9
            lab(mx, (a[1] + b[1]) / 2 + 5, name, 'end' if name_side == 'left' else 'start')

    # ---------------- associations
    vert('ROLE', 'USER', .5, '1', '0..*', 'attribue')
    horiz('USER', 'MEM', .22, '1', '0..1', 'possède')
    vert('USER', 'LOG', .3, '0..1', '0..*', 'auteur')
    # Utilisateur 0..1 — 0..* Paiement (personnel qui encaisse)
    a = P('USER', 'bottom', .8); b = P('PAY', 'top', .25); ym = R3 - 34
    path([a, (a[0], ym), (b[0], ym), b])
    lab(a[0] + 8, a[1] + 19, '0..1', 'start', 'm'); lab(b[0] + 8, b[1] - 8, '0..*', 'start', 'm')
    lab((a[0] + b[0]) / 2, ym - 8, 'encaisse')
    # Adhérent ◆ Abonnement (composition : l'abonnement est supprimé avec l'adhérent)
    a = P('MEM', 'top', .25); b = (a[0], BOX['ABO'][1] + BOX['ABO'][3])
    path([a, b], comp=True)
    lab(a[0] + 16, a[1] - 26, '1', 'start', 'm'); lab(b[0] + 8, b[1] + 19, '0..*', 'start', 'm')
    horiz('MEM', 'LOAN', .25, '1', '0..*', 'emprunte')
    # Adhérent 1 — 0..* Réservation (couloir haut)
    lane_a, lane_b = R2 - 58, R2 - 28
    a = P('RESA', 'bottom', .12); b = P('MEM', 'top', .58)
    path([a, (a[0], lane_a), (b[0], lane_a), b])
    lab(a[0] + 8, a[1] + 19, '0..*', 'start', 'm'); lab(b[0] - 8, b[1] - 8, '1', 'end', 'm')
    lab((a[0] + b[0]) / 2, lane_a - 8, 'réserve')
    # Adhérent 0..* — 0..* Livre : favoris (couloir bas)
    a = P('MEM', 'top', .86); b = P('BOOK', 'top', .14)
    path([a, (a[0], lane_b), (b[0], lane_b), b])
    lab(a[0] + 8, a[1] - 8, '0..*', 'start', 'm'); lab(b[0] + 8, b[1] - 8, '0..*', 'start', 'm')
    lab(X[2] + CW[2] / 2, lane_b + 19, 'favoris')
    # Réservation 0..* — 0..1 Exemplaire mis de côté
    vert('RESA', 'COPY', .62, '0..*', '0..1', 'mis de côté', name_side='right')
    # Réservation 0..* — 1 Livre
    a = P('RESA', 'right', .45); b = (X[4] + CW[4] * .62, R2)
    path([a, (b[0], a[1]), b])
    lab(a[0] + 6, a[1] - 7, '0..*', 'start', 'm'); lab(b[0] + 8, b[1] - 8, '1', 'start', 'm')
    lab((a[0] + b[0]) / 2, a[1] - 8, 'concerne')
    # Exemplaire 1 — 0..* Emprunt
    horiz('LOAN', 'COPY', .25, '0..*', '1', 'porte sur')
    # Livre ◆ Exemplaire
    horiz('COPY', 'BOOK', .25, '0..*', '1', None, comp=True)
    lab((P('COPY', 'right', .25)[0] + X[4]) / 2, P('COPY', 'right', .25)[1] + 19, 'exemplaires')
    # Emprunt 0..1 — 0..1 Pénalité
    vert('LOAN', 'PEN', .5, '0..1', '0..1', 'génère')
    # Emprunt ◆ Prolongation
    a = P('LOAN', 'right', .86); b = P('EXT', 'top', .3)
    path([a, (b[0], a[1]), b], comp=True)
    lab(a[0] + 30, a[1] - 8, '1', 'start', 'm'); lab(b[0] + 8, b[1] - 8, '0..*', 'start', 'm')
    lab(b[0] + 8, (a[1] + b[1]) / 2 + 10, 'prolongations', 'start')
    # Adhérent 1 — 0..* Pénalité
    a = P('MEM', 'right', .88); b = P('PEN', 'left', .22); xm = X[2] - gap / 2
    path([a, (xm, a[1]), (xm, b[1]), b])
    lab(a[0] + 6, a[1] - 7, '1', 'start', 'm'); lab(b[0] - 6, b[1] - 7, '0..*', 'end', 'm')
    lab(xm - 7, (a[1] + b[1]) / 2 + 5, 'doit', 'end')
    # Pénalité 1 — 0..* Paiement
    a = (X[1] + CW[1], P('PEN', 'left', .72)[1]); b = P('PEN', 'left', .72)
    path([a, b])
    lab(a[0] + 6, a[1] - 7, '0..*', 'start', 'm'); lab(b[0] - 6, b[1] - 7, '1', 'end', 'm')
    lab((a[0] + b[0]) / 2, a[1] + 19, 'règle')
    # Livre — Auteur / Catégorie / Éditeur
    for key, t, m_book, m_other, name in (('AUT', .5, '0..*', '1..*', 'écrit par'), ('CAT', .5, '0..*', '1', 'classé dans'),
                                          ('PUB', .5, '0..*', '0..1', 'publié par')):
        yy = P(key, 'left', t)[1]
        a = (X[4] + CW[4], yy); b = (X[5], yy)
        path([a, b])
        lab(a[0] + 6, a[1] - 7, m_book, 'start', 'm'); lab(b[0] - 6, b[1] - 7, m_other, 'end', 'm')
        lab((a[0] + b[0]) / 2, a[1] + 19, name)

    # légende
    lx, ly = W - 222, EY + 20
    links.append(f'<rect x="{lx - 16}" y="{ly - 18}" width="218" height="150" rx="8" fill="#FAFBFA" stroke="#D5DED9"/>')
    links.append(f'<path d="M{lx + 70},{ly + 8} L{lx},{ly + 8}" stroke="{LINE}" stroke-width="1.7" marker-start="url(#comp)"/>')
    lab(lx + 80, ly + 13, 'composition', 'start')
    links.append(f'<path d="M{lx},{ly + 40} L{lx + 70},{ly + 40}" stroke="{LINE}" stroke-width="1.7"/>')
    lab(lx + 80, ly + 45, 'association', 'start')
    lab(lx, ly + 76, 'souligné : méthode de classe', 'start')
    lab(lx, ly + 98, '- : attribut privé', 'start')
    lab(lx, ly + 120, '0..* : zéro ou plusieurs', 'start')

    svg.parts = links + boxes + labels
    svg.save(os.path.join(OUT, 'diagramme-classes.svg'))


use_case_diagram()
class_diagram()
print('ok')
