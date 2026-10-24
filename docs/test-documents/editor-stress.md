# Stress test dell'editor

Documento di prova per la resa della formattazione nell'editor di Lettera, con particolare attenzione agli elementi annidati. Ogni sezione dice cosa ci si aspetta di vedere: se la resa non corrisponde, c'è un problema. Lo script `scripts/editor-stress/run.mjs` apre questo file nel browser headless, controlla la struttura del documento e verifica che salvarlo e riaprirlo non cambi nulla.

## 1. Segni in linea, uno per volta

Testo **grassetto**, *corsivo*, <u>sottolineato</u>, ~~barrato~~, ==evidenziato==, `codice in linea`, apice x^2^, pedice H~2~O e un [collegamento](https://example.com).

## 2. Segni in linea combinati

Grassetto con dentro un *corsivo* e poi di nuovo grassetto: **inizio *corsivo interno* fine**.

Corsivo con dentro un **grassetto** e un `codice`: *inizio **grassetto interno** e `codice interno` fine*.

Tre segni insieme: ***grassetto e corsivo*** e ~~**barrato e grassetto**~~ e ==**evidenziato e grassetto**==.

Evidenziato con un corsivo dentro: ==evidenziato *con corsivo* dentro==.

Collegamento con formattazione dentro: [un **link** con *corsivo* e `codice`](https://example.com/annidato).

Grassetto che contiene un collegamento: **prima [link nel grassetto](https://example.com/b) dopo**.

Sottolineato e grassetto: <u>**sottolineato in grassetto**</u>.

Apice e pedice dentro il grassetto: **E = mc^2^ e CO~2~**.

## 3. Caratteri che somigliano alla sintassi

Questi simboli devono restare testo normale, senza diventare formule, apici o pedici.

Prezzi in dollari: costa 5$ oggi e 10$ domani.

Asterischi letterali: 2 \* 3 \* 4 = 24 e \*non corsivo\*.

Tilde da sola: siamo a ~ 30 km, cioè circa.

Accento circonflesso isolato: la potenza si scrive a ^ b.

Uguali doppi in un confronto: `a == b` dentro il codice, e fuori a == b.

Parentesi graffe che non sono variabili: { chiave: valore }.

Trattino basso dentro le parole: nome_file_lungo.txt e snake_case_qualunque.

## 4. Titoli con formattazione

### Titolo con **grassetto** e *corsivo*

#### Titolo con `codice` e [link](https://example.com/titolo)

##### Titolo con formula $a^2 + b^2 = c^2$

###### Titolo di sesto livello con *corsivo*

## 5. Elenchi annidati in profondità

- Livello 1
  - Livello 2
    - Livello 3
      - Livello 4
        - Livello 5 con **grassetto**, *corsivo* e `codice`
      - Di nuovo livello 4
    - Di nuovo livello 3
  - Di nuovo livello 2
- Di nuovo livello 1

## 6. Elenchi misti

1. Primo numerato
   - Puntato dentro un numerato
   - Secondo puntato
     1. Numerato dentro un puntato dentro un numerato
     2. Secondo numerato del terzo livello
2. Secondo numerato
   1. Numerato dentro un numerato
   2. Ancora
3. Terzo numerato

- Puntato che contiene un elenco di attività:
  - [ ] Attività annidata da fare
  - [x] Attività annidata completata

## 7. Elenchi di attività annidati

- [ ] Attività principale
  - [x] Sotto-attività completata
  - [ ] Sotto-attività da fare
    - [ ] Sotto-sotto-attività con **grassetto**
- [x] Seconda attività principale con `codice` e [link](https://example.com/task)

## 8. Voci di elenco con più blocchi

- Prima voce, primo paragrafo.

  Prima voce, secondo paragrafo dentro la stessa voce.

- Seconda voce con un blocco di codice:

  ```js
  const annidato = true;
  ```

- Terza voce con una citazione:

  > Citazione dentro una voce di elenco.

- Quarta voce con una formula a blocco:

  $$
  \sum_{i=1}^{n} i = \frac{n(n+1)}{2}
  $$

## 9. Citazioni annidate

> Primo livello di citazione con **grassetto**.
>
> > Secondo livello di citazione con *corsivo*.
> >
> > > Terzo livello di citazione con `codice`.

> Citazione che contiene un elenco:
>
> - Voce uno
> - Voce due
>   - Voce annidata nella citazione
>
> 1. Numerata uno
> 2. Numerata due

> Citazione con un blocco di codice:
>
> ```python
> print("dentro una citazione")
> ```

## 10. Riquadri con contenuto ricco

> [!info]
> Riquadro con un solo paragrafo, **grassetto** e $x^2$ in linea.

> [!tip] Titolo del riquadro
> Riquadro con un titolo e un paragrafo.

> [!warning]
> Primo paragrafo del riquadro.
>
> Secondo paragrafo del riquadro.

> [!note]
> Riquadro che contiene un elenco:
>
> - Prima voce nel riquadro
> - Seconda voce nel riquadro
>   - Voce annidata nel riquadro

> [!success]
> Riquadro con elenco di attività:
>
> - [x] Fatto
> - [ ] Da fare

> [!error]
> Riquadro con un blocco di codice:
>
> ```ts
> const errore: string = "nel riquadro";
> ```

## 11. Tabelle con formattazione nelle celle

| Colonna                 | Formattazione                      | Speciale            |
| ----------------------- | ---------------------------------- | ------------------- |
| **grassetto**           | *corsivo* e `codice`               | $\alpha + \beta$    |
| [link](https://example.com/t) | ~~barrato~~ e ==evidenziato==  | x^2^ e H~2~O        |
| cella con \| barra      | <u>sottolineato</u>                | {{autore}}          |

## 12. Formule e diagrammi in contesto

Formula in linea all'inizio: $a+b$ seguita da testo, e una alla fine $c+d$.

Due formule vicine: $x$ e $y$, poi $\frac{1}{2}$.

$$
\begin{aligned}
f(x) &= x^2 \\
g(x) &= \sqrt{x}
\end{aligned}
$$

```mermaid
graph LR
  A[Inizio] --> B{Scelta}
  B -->|sì| C[Fine]
  B -->|no| A
```

## 13. Note a piè di pagina in contesto

Una nota in un paragrafo[^uno].

- Una nota dentro un elenco[^due]

> Una nota dentro una citazione[^tre].

| Tabella con nota |
| ---------------- |
| cella[^quattro]  |

[^uno]: Prima nota con **grassetto**.
[^due]: Seconda nota con `codice`.
[^tre]: Terza nota con [link](https://example.com/nota).
[^quattro]: Quarta nota.

## 14. Colonne con contenuto annidato

::: layout-row
::: layout-column {width="50%"}
### Colonna sinistra

- Elenco nella colonna
  - Voce annidata nella colonna

> Citazione nella colonna
:::
::: layout-column {width="50%"}
### Colonna destra

> [!info]
> Riquadro nella colonna

```js
const colonna = "destra";
```
:::
:::

## 15. Codice che contiene sintassi

```markdown
# Questo non è un titolo
- e questo non è un elenco
**né questo un grassetto**
$non una formula$
```

```html
<div data-type="callout">non un riquadro</div>
```

Codice in linea con simboli: `**non grassetto**`, `$non formula$`, `==non evidenziato==`, `<b>tag</b>`.

## 16. Interruzioni di riga e separatori

Prima riga con a capo forzato\
seconda riga dello stesso paragrafo.

---

Paragrafo dopo un separatore.

## 17. Variabili

Autore: {{autore}}, data: {{data}}, in **grassetto**: **{{titolo}}**.

## 18. Testo lungo e lingue diverse

Una parola lunghissima senza spazi: Supercalifragilistichespiralidososupercalifragilistichespiralidososupercalifragilistichespiralidoso.

Lettere accentate àèéìòù ÀÈÉÌÒÙ, «virgolette» “inglesi”, greco αβγ, cinese 你好, arabo مرحبا, emoji 📄✅.
