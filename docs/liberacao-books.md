# Books na versão pública (`/vitrine`)

## Quem aparece na vitrine (lista e mapa)

A vitrine mostra, **na lista e no mapa**, o subconjunto dos empreendimentos
que têm pin no mapa dos corretores e também um book aprovado para clientes:
book e tabela de vendas confirmados em
`data/materials.json`, endereço conferido e coordenadas exatas validadas
(`isMapEligible` em `lib/catalog-rules.ts`). Quem estiver sem book, sem tabela
ou sem localização validada fica fora da lista e do mapa dos clientes.

Preços, tabelas, unidades, vagas e informações internas nunca vão para a
vitrine. A área interna dos corretores continua mostrando todo o catálogo.

## "Ver book": revisão individual obrigatória

Todo empreendimento da vitrine precisa ter uma decisão vigente `approved:true`
para o mesmo `projectId`, `fileUrl` e `sha256` da cópia entregue pelo Drive.
Sem essa correspondência exata, ou com decisão desfavorável, retirada ou
`needsClientVersion`, o empreendimento fica fora da lista e do mapa públicos.

## Versão para clientes (opcional)

Se for preparada uma versão do book para clientes, registre-a em
`catalog.json → clientBook` com `url`, `name` e `sha256`, e a aprovação em
`data/public-book-releases.json` para o `fileUrl` e o `sha256` **dela**:

```json
"clientBook": {
  "name": "Book Style - clientes.pdf",
  "url": "https://drive.google.com/file/d/…/view?usp=drivesdk",
  "sha256": "…"
}
```

Com essa aprovação, "Ver book" passa a abrir a versão para clientes. Sem uma
decisão favorável para o clientBook, ele não é liberado; o original só pode
ser usado quando a própria cópia original também tiver decisão vigente
favorável para o mesmo link e SHA-256.

## Registro de revisões (obrigatório para a vitrine)

O arquivo `public-book-releases.json` continua válido como histórico (só se
acrescentam entradas; a última prevalece) e é usado para liberar a versão para
clientes. Não apague o arquivo.

### 1. Registrar a versão de cada book em `catalog.json`
Para cada empreendimento com `book`, gravar o SHA-256 (64 caracteres
hexadecimais, minúsculos) do PDF **que está no link `book.url`** (a cópia no
Google Drive, não o original do SharePoint):

```json
"book": {
  "name": "Book Style.pdf",
  "url": "https://drive.google.com/file/d/…/view?usp=drivesdk",
  "sha256": "99bda203cb3d1820e9c75c84f5f5fe789ae2c72d551c21f19aabe8bd36502a97"
}
```

Atualize o `sha256` sempre que o arquivo do Drive mudar.

### 2. Revisar o conteúdo e registrar a decisão
Ler **todas as páginas** do PDF. Reprovar se houver:
- preço, valor, tabela de vendas, fluxo de pagamento, sinal, parcelas ou
  condições comerciais;
- lista de unidades disponíveis, espelho de vendas ou reservas;
- dados internos (comissão, contatos internos, observações para corretores).

Registrar a decisão em `data/public-book-releases.json`:

```json
{
  "schemaVersion": 1,
  "description": "…",
  "releases": [
    {
      "projectId": "style",
      "fileUrl": "https://drive.google.com/file/d/…/view?usp=drivesdk",
      "sha256": "99bda203cb3d1820e9c75c84f5f5fe789ae2c72d551c21f19aabe8bd36502a97",
      "approved": true,
      "reviewedAt": "2026-11-24",
      "reviewedBy": "ChatGPT",
      "notes": "114 páginas lidas; sem preços, tabelas ou condições comerciais."
    }
  ]
}
```

- Reprovado: o mesmo formato, com `"approved": false` e o motivo em `notes`.
- Nova versão do PDF: **acrescente** uma nova entrada com o novo `sha256`. Não
  edite nem apague entradas antigas: a última decisão prevalece.
- Antes de substituir um book já aprovado no mesmo link, acrescente uma
  retirada com `"approved": false` e `"withdrawn": true`, publique e confirme
  a retirada na produção. Só então substitua o PDF, calcule o novo SHA-256,
  leia todas as páginas e registre a nova decisão.
- O histórico inclui decisões do book original e do `clientBook`; nunca
  substitua ou remova entradas anteriores.
- Não apague o arquivo `public-book-releases.json`: a vitrine depende dele.

### 3. Conferência
A verificação automática do GitHub valida o formato do arquivo (ids
existentes, `sha256` com 64 caracteres hexadecimais, `approved` booleano, data
`AAAA-MM-DD`, `withdrawn` só junto com `approved: false`, `needsClientVersion` booleano, `clientBook` com `url` e `sha256` válidos). Na área interna, o detalhe de cada empreendimento mostra a
situação do book na vitrine:

| Situação | Significado |
| --- | --- |
| Na vitrine, com "Ver book" | Abre o book vinculado. |
| Na vitrine, com a versão para clientes | Abre o `clientBook` aprovado. |
| Fora da vitrine | Falta pin elegível ou book aprovado para clientes. |
| Sem "Ver book" | O arquivo vinculado parece ser uma tabela (trava automática). |

