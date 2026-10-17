# Stress test di stampa

Documento di prova per la stampa e l'esportazione PDF di Lettera. Ogni sezione mette alla prova un caso diverso: interruzioni di pagina, righe che non si possono spezzare, tabelle larghe e lunghe, elementi che l'editor disegna da sé (formule, diagrammi).

## 1\. Titoli

# Titolo 1

## Titolo 2

### Titolo 3

#### Titolo 4

##### Titolo 5

###### Titolo 6

## 2\. Testo in linea

Testo **grassetto**, *corsivo*, ***grassetto corsivo***, ~~barrato~~, `codice in linea`, ==evidenziato== e un [collegamento a example.com](https://example.com). Un paragrafo con una nota a piè di pagina[^1] e una seconda nota[^2].

Una parola lunghissima senza spazi: SupercalifragilistichespiralidososupercalifragilistichespiralidososupercalifragilistichespiralidosoAncoraEAncoraSenzaSpazi.

Un indirizzo lunghissimo: [https://example.com/un/percorso/molto/molto/lungo/che/non/contiene/spazi/e/deve/andare/a/capo/da/qualche/parte/senza/uscire/dal/margine?parametro=valore&altro=ancora-piu-lungo-del-precedente](https://example.com/un/percorso/molto/molto/lungo/che/non/contiene/spazi/e/deve/andare/a/capo/da/qualche/parte/senza/uscire/dal/margine?parametro=valore&altro=ancora-piu-lungo-del-precedente)

Lettere e simboli: àèéìòù ÀÈÉÌÒÙ ç ñ ß æ œ — «virgolette» “inglesi” ‘singole’ … € £ ¥ © ® ™ ° ± × ÷ ≤ ≥ ≠ ∞ √ ∑ π. Greco: αβγδε ΑΒΓΔΕ. Cinese: 你好世界. Giapponese: こんにちは. Arabo (da destra a sinistra): مرحبا بالعالم. Emoji: 📄🖨️✅❌🎉.

## 3\. Elenchi

-   Primo livello
    
    -   Secondo livello
        
        -   Terzo livello con un testo abbastanza lungo da andare a capo almeno una volta sulla pagina stampata, per vedere il rientro della seconda riga.
            
    -   Di nuovo secondo livello
        
-   Ancora primo livello
    

1.  Elenco numerato che parte da sette
    
2.  Otto
    
3.  Nove
    
4.  Dieci (numero a due cifre)
    

- [x] Attività completata
- [ ] Attività da fare
- [ ] Attività da fare con un testo lungo che va a capo per controllare come si allinea la seconda riga rispetto alla casella di spunta.

## 4\. Citazioni e riquadri

> Una citazione semplice.
> 
> > Una citazione dentro un'altra citazione.

> [!info]
> Riquadro di tipo **info**: il testo deve restare leggibile anche in bianco e nero.

> [!note]
> Riquadro di tipo **note**: il testo deve restare leggibile anche in bianco e nero.

> [!tip]
> Riquadro di tipo **tip**: il testo deve restare leggibile anche in bianco e nero.

> [!success]
> Riquadro di tipo **success**: il testo deve restare leggibile anche in bianco e nero.

> [!warning]
> Riquadro di tipo **warning**: il testo deve restare leggibile anche in bianco e nero.

> [!caution]
> Riquadro di tipo **caution**: il testo deve restare leggibile anche in bianco e nero.

> [!important]
> Riquadro di tipo **important**: il testo deve restare leggibile anche in bianco e nero.

> [!error]
> Riquadro di tipo **error**: il testo deve restare leggibile anche in bianco e nero.

## 5\. Formule e diagrammi

Una formula in linea: $E = mc^2$, e una frazione $\frac{a}{b}$.

$$
\int_0^\infty e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}
$$

```mermaid
graph TD
  A[Scrivo] --> B{Stampo?}
  B -->|Sì| C[Pannello di stampa]
  B -->|No| D[Continuo a scrivere]
```

## 6\. Immagine

![Icona di Lettera](immagine.png)

## 7\. Codice

```typescript
// Una riga molto lunga che supera la larghezza della pagina: deve andare a capo o essere tagliata in modo leggibile, non uscire dal margine destro del foglio.
const riga = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
```

Un blocco di codice lungo, che deve attraversare un'interruzione di pagina:

```python
riga_01 = calcola(1, fattore=3, nome="elemento numero 1")  # commento 1
riga_02 = calcola(2, fattore=6, nome="elemento numero 2")  # commento 2
riga_03 = calcola(3, fattore=9, nome="elemento numero 3")  # commento 3
riga_04 = calcola(4, fattore=12, nome="elemento numero 4")  # commento 4
riga_05 = calcola(5, fattore=15, nome="elemento numero 5")  # commento 5
riga_06 = calcola(6, fattore=18, nome="elemento numero 6")  # commento 6
riga_07 = calcola(7, fattore=21, nome="elemento numero 7")  # commento 7
riga_08 = calcola(8, fattore=24, nome="elemento numero 8")  # commento 8
riga_09 = calcola(9, fattore=27, nome="elemento numero 9")  # commento 9
riga_10 = calcola(10, fattore=30, nome="elemento numero 10")  # commento 10
riga_11 = calcola(11, fattore=33, nome="elemento numero 11")  # commento 11
riga_12 = calcola(12, fattore=36, nome="elemento numero 12")  # commento 12
riga_13 = calcola(13, fattore=39, nome="elemento numero 13")  # commento 13
riga_14 = calcola(14, fattore=42, nome="elemento numero 14")  # commento 14
riga_15 = calcola(15, fattore=45, nome="elemento numero 15")  # commento 15
riga_16 = calcola(16, fattore=48, nome="elemento numero 16")  # commento 16
riga_17 = calcola(17, fattore=51, nome="elemento numero 17")  # commento 17
riga_18 = calcola(18, fattore=54, nome="elemento numero 18")  # commento 18
riga_19 = calcola(19, fattore=57, nome="elemento numero 19")  # commento 19
riga_20 = calcola(20, fattore=60, nome="elemento numero 20")  # commento 20
riga_21 = calcola(21, fattore=63, nome="elemento numero 21")  # commento 21
riga_22 = calcola(22, fattore=66, nome="elemento numero 22")  # commento 22
riga_23 = calcola(23, fattore=69, nome="elemento numero 23")  # commento 23
riga_24 = calcola(24, fattore=72, nome="elemento numero 24")  # commento 24
riga_25 = calcola(25, fattore=75, nome="elemento numero 25")  # commento 25
riga_26 = calcola(26, fattore=78, nome="elemento numero 26")  # commento 26
riga_27 = calcola(27, fattore=81, nome="elemento numero 27")  # commento 27
riga_28 = calcola(28, fattore=84, nome="elemento numero 28")  # commento 28
riga_29 = calcola(29, fattore=87, nome="elemento numero 29")  # commento 29
riga_30 = calcola(30, fattore=90, nome="elemento numero 30")  # commento 30
riga_31 = calcola(31, fattore=93, nome="elemento numero 31")  # commento 31
riga_32 = calcola(32, fattore=96, nome="elemento numero 32")  # commento 32
riga_33 = calcola(33, fattore=99, nome="elemento numero 33")  # commento 33
riga_34 = calcola(34, fattore=102, nome="elemento numero 34")  # commento 34
riga_35 = calcola(35, fattore=105, nome="elemento numero 35")  # commento 35
riga_36 = calcola(36, fattore=108, nome="elemento numero 36")  # commento 36
riga_37 = calcola(37, fattore=111, nome="elemento numero 37")  # commento 37
riga_38 = calcola(38, fattore=114, nome="elemento numero 38")  # commento 38
riga_39 = calcola(39, fattore=117, nome="elemento numero 39")  # commento 39
riga_40 = calcola(40, fattore=120, nome="elemento numero 40")  # commento 40
riga_41 = calcola(41, fattore=123, nome="elemento numero 41")  # commento 41
riga_42 = calcola(42, fattore=126, nome="elemento numero 42")  # commento 42
riga_43 = calcola(43, fattore=129, nome="elemento numero 43")  # commento 43
riga_44 = calcola(44, fattore=132, nome="elemento numero 44")  # commento 44
riga_45 = calcola(45, fattore=135, nome="elemento numero 45")  # commento 45
riga_46 = calcola(46, fattore=138, nome="elemento numero 46")  # commento 46
riga_47 = calcola(47, fattore=141, nome="elemento numero 47")  # commento 47
riga_48 = calcola(48, fattore=144, nome="elemento numero 48")  # commento 48
riga_49 = calcola(49, fattore=147, nome="elemento numero 49")  # commento 49
riga_50 = calcola(50, fattore=150, nome="elemento numero 50")  # commento 50
riga_51 = calcola(51, fattore=153, nome="elemento numero 51")  # commento 51
riga_52 = calcola(52, fattore=156, nome="elemento numero 52")  # commento 52
riga_53 = calcola(53, fattore=159, nome="elemento numero 53")  # commento 53
riga_54 = calcola(54, fattore=162, nome="elemento numero 54")  # commento 54
riga_55 = calcola(55, fattore=165, nome="elemento numero 55")  # commento 55
riga_56 = calcola(56, fattore=168, nome="elemento numero 56")  # commento 56
riga_57 = calcola(57, fattore=171, nome="elemento numero 57")  # commento 57
riga_58 = calcola(58, fattore=174, nome="elemento numero 58")  # commento 58
riga_59 = calcola(59, fattore=177, nome="elemento numero 59")  # commento 59
riga_60 = calcola(60, fattore=180, nome="elemento numero 60")  # commento 60
riga_61 = calcola(61, fattore=183, nome="elemento numero 61")  # commento 61
riga_62 = calcola(62, fattore=186, nome="elemento numero 62")  # commento 62
riga_63 = calcola(63, fattore=189, nome="elemento numero 63")  # commento 63
riga_64 = calcola(64, fattore=192, nome="elemento numero 64")  # commento 64
riga_65 = calcola(65, fattore=195, nome="elemento numero 65")  # commento 65
riga_66 = calcola(66, fattore=198, nome="elemento numero 66")  # commento 66
riga_67 = calcola(67, fattore=201, nome="elemento numero 67")  # commento 67
riga_68 = calcola(68, fattore=204, nome="elemento numero 68")  # commento 68
riga_69 = calcola(69, fattore=207, nome="elemento numero 69")  # commento 69
riga_70 = calcola(70, fattore=210, nome="elemento numero 70")  # commento 70
riga_71 = calcola(71, fattore=213, nome="elemento numero 71")  # commento 71
riga_72 = calcola(72, fattore=216, nome="elemento numero 72")  # commento 72
riga_73 = calcola(73, fattore=219, nome="elemento numero 73")  # commento 73
riga_74 = calcola(74, fattore=222, nome="elemento numero 74")  # commento 74
riga_75 = calcola(75, fattore=225, nome="elemento numero 75")  # commento 75
riga_76 = calcola(76, fattore=228, nome="elemento numero 76")  # commento 76
riga_77 = calcola(77, fattore=231, nome="elemento numero 77")  # commento 77
riga_78 = calcola(78, fattore=234, nome="elemento numero 78")  # commento 78
riga_79 = calcola(79, fattore=237, nome="elemento numero 79")  # commento 79
riga_80 = calcola(80, fattore=240, nome="elemento numero 80")  # commento 80
riga_81 = calcola(81, fattore=243, nome="elemento numero 81")  # commento 81
riga_82 = calcola(82, fattore=246, nome="elemento numero 82")  # commento 82
riga_83 = calcola(83, fattore=249, nome="elemento numero 83")  # commento 83
riga_84 = calcola(84, fattore=252, nome="elemento numero 84")  # commento 84
riga_85 = calcola(85, fattore=255, nome="elemento numero 85")  # commento 85
riga_86 = calcola(86, fattore=258, nome="elemento numero 86")  # commento 86
riga_87 = calcola(87, fattore=261, nome="elemento numero 87")  # commento 87
riga_88 = calcola(88, fattore=264, nome="elemento numero 88")  # commento 88
riga_89 = calcola(89, fattore=267, nome="elemento numero 89")  # commento 89
riga_90 = calcola(90, fattore=270, nome="elemento numero 90")  # commento 90
```

## 8\. Tabelle

Tabella larga, con otto colonne e testo lungo nelle celle:

| Colonna uno                             | Colonna due | Colonna tre                                    | Colonna quattro | Colonna cinque                | Colonna sei | Colonna sette | Colonna otto |
| --------------------------------------- | ----------- | ---------------------------------------------- | --------------- | ----------------------------- | ----------- | ------------- | ------------ |
| Testo abbastanza lungo da andare a capo | Breve       | ParolaLunghissimaSenzaSpaziCheNonSiPuoSpezzare | 123,45 €        | Altro testo lungo nella cella | x           | y             | z            |
| Seconda riga                            | con         | più                                            | celle           | piene                         | di          | testo         | qui          |

Tabella con allineamenti diversi:

| Sinistra        | Centro          | Destra          |
| --------------- | --------------- | --------------- |
| a               | b               | c               |
| testo più lungo | testo più lungo | testo più lungo |

Tabella lunga, che deve attraversare almeno un'interruzione di pagina (l'intestazione dovrebbe ripetersi su ogni pagina):

| N.  | Voce    | Descrizione                      | Importo  |
| --- | ------- | -------------------------------- | -------- |
| 1   | Voce 1  | Descrizione della voce numero 1  | 12.50 €  |
| 2   | Voce 2  | Descrizione della voce numero 2  | 25.00 €  |
| 3   | Voce 3  | Descrizione della voce numero 3  | 37.50 €  |
| 4   | Voce 4  | Descrizione della voce numero 4  | 50.00 €  |
| 5   | Voce 5  | Descrizione della voce numero 5  | 62.50 €  |
| 6   | Voce 6  | Descrizione della voce numero 6  | 75.00 €  |
| 7   | Voce 7  | Descrizione della voce numero 7  | 87.50 €  |
| 8   | Voce 8  | Descrizione della voce numero 8  | 100.00 € |
| 9   | Voce 9  | Descrizione della voce numero 9  | 112.50 € |
| 10  | Voce 10 | Descrizione della voce numero 10 | 125.00 € |
| 11  | Voce 11 | Descrizione della voce numero 11 | 137.50 € |
| 12  | Voce 12 | Descrizione della voce numero 12 | 150.00 € |
| 13  | Voce 13 | Descrizione della voce numero 13 | 162.50 € |
| 14  | Voce 14 | Descrizione della voce numero 14 | 175.00 € |
| 15  | Voce 15 | Descrizione della voce numero 15 | 187.50 € |
| 16  | Voce 16 | Descrizione della voce numero 16 | 200.00 € |
| 17  | Voce 17 | Descrizione della voce numero 17 | 212.50 € |
| 18  | Voce 18 | Descrizione della voce numero 18 | 225.00 € |
| 19  | Voce 19 | Descrizione della voce numero 19 | 237.50 € |
| 20  | Voce 20 | Descrizione della voce numero 20 | 250.00 € |
| 21  | Voce 21 | Descrizione della voce numero 21 | 262.50 € |
| 22  | Voce 22 | Descrizione della voce numero 22 | 275.00 € |
| 23  | Voce 23 | Descrizione della voce numero 23 | 287.50 € |
| 24  | Voce 24 | Descrizione della voce numero 24 | 300.00 € |
| 25  | Voce 25 | Descrizione della voce numero 25 | 312.50 € |
| 26  | Voce 26 | Descrizione della voce numero 26 | 325.00 € |
| 27  | Voce 27 | Descrizione della voce numero 27 | 337.50 € |
| 28  | Voce 28 | Descrizione della voce numero 28 | 350.00 € |
| 29  | Voce 29 | Descrizione della voce numero 29 | 362.50 € |
| 30  | Voce 30 | Descrizione della voce numero 30 | 375.00 € |
| 31  | Voce 31 | Descrizione della voce numero 31 | 387.50 € |
| 32  | Voce 32 | Descrizione della voce numero 32 | 400.00 € |
| 33  | Voce 33 | Descrizione della voce numero 33 | 412.50 € |
| 34  | Voce 34 | Descrizione della voce numero 34 | 425.00 € |
| 35  | Voce 35 | Descrizione della voce numero 35 | 437.50 € |
| 36  | Voce 36 | Descrizione della voce numero 36 | 450.00 € |
| 37  | Voce 37 | Descrizione della voce numero 37 | 462.50 € |
| 38  | Voce 38 | Descrizione della voce numero 38 | 475.00 € |
| 39  | Voce 39 | Descrizione della voce numero 39 | 487.50 € |
| 40  | Voce 40 | Descrizione della voce numero 40 | 500.00 € |
| 41  | Voce 41 | Descrizione della voce numero 41 | 512.50 € |
| 42  | Voce 42 | Descrizione della voce numero 42 | 525.00 € |
| 43  | Voce 43 | Descrizione della voce numero 43 | 537.50 € |
| 44  | Voce 44 | Descrizione della voce numero 44 | 550.00 € |
| 45  | Voce 45 | Descrizione della voce numero 45 | 562.50 € |
| 46  | Voce 46 | Descrizione della voce numero 46 | 575.00 € |
| 47  | Voce 47 | Descrizione della voce numero 47 | 587.50 € |
| 48  | Voce 48 | Descrizione della voce numero 48 | 600.00 € |
| 49  | Voce 49 | Descrizione della voce numero 49 | 612.50 € |
| 50  | Voce 50 | Descrizione della voce numero 50 | 625.00 € |
| 51  | Voce 51 | Descrizione della voce numero 51 | 637.50 € |
| 52  | Voce 52 | Descrizione della voce numero 52 | 650.00 € |
| 53  | Voce 53 | Descrizione della voce numero 53 | 662.50 € |
| 54  | Voce 54 | Descrizione della voce numero 54 | 675.00 € |
| 55  | Voce 55 | Descrizione della voce numero 55 | 687.50 € |
| 56  | Voce 56 | Descrizione della voce numero 56 | 700.00 € |
| 57  | Voce 57 | Descrizione della voce numero 57 | 712.50 € |
| 58  | Voce 58 | Descrizione della voce numero 58 | 725.00 € |
| 59  | Voce 59 | Descrizione della voce numero 59 | 737.50 € |
| 60  | Voce 60 | Descrizione della voce numero 60 | 750.00 € |
| 61  | Voce 61 | Descrizione della voce numero 61 | 762.50 € |
| 62  | Voce 62 | Descrizione della voce numero 62 | 775.00 € |
| 63  | Voce 63 | Descrizione della voce numero 63 | 787.50 € |
| 64  | Voce 64 | Descrizione della voce numero 64 | 800.00 € |
| 65  | Voce 65 | Descrizione della voce numero 65 | 812.50 € |
| 66  | Voce 66 | Descrizione della voce numero 66 | 825.00 € |
| 67  | Voce 67 | Descrizione della voce numero 67 | 837.50 € |
| 68  | Voce 68 | Descrizione della voce numero 68 | 850.00 € |
| 69  | Voce 69 | Descrizione della voce numero 69 | 862.50 € |
| 70  | Voce 70 | Descrizione della voce numero 70 | 875.00 € |

## 9\. Righe orizzontali e paragrafi lunghi

Sopra questo paragrafo c'è il titolo, sotto una riga orizzontale.

---

Paragrafo lungo 1. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.

Paragrafo lungo 2. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.

Paragrafo lungo 3. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.

Paragrafo lungo 4. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.

Paragrafo lungo 5. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.

Paragrafo lungo 6. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.

Paragrafo lungo 7. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.

Paragrafo lungo 8. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.

Paragrafo lungo 9. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.

Paragrafo lungo 10. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.

Paragrafo lungo 11. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.

Paragrafo lungo 12. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.

## 10\. Titolo vicino alla fine della pagina

Il titolo qui sopra non dovrebbe mai restare da solo in fondo a una pagina, staccato dal suo testo.

[^1]: Testo della prima nota a piè di pagina.
[^2]: Testo della seconda nota, un po' più lungo, per vedere come va a capo in fondo al documento stampato.