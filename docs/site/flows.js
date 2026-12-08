// Step by step flows of Vouch, rendered by the sequence player in site.js. Every name below comes from the code.
(function () {
  'use strict';
  var A = {
    human: { id: 'human', label: 'Humain', sub: 'MetaMask' },
    dash: { id: 'dash', label: 'Dashboard', sub: 'apps/web' },
    issuer: { id: 'issuer', label: 'Issuer', sub: 'apps/issuer' },
    verifier: { id: 'verifier', label: 'Verifier UE', sub: 'eudiw.dev' },
    wallet: { id: 'wallet', label: 'Wallet EUDI', sub: 'Paradym' },
    registry: { id: 'registry', label: 'VouchRegistry', sub: 'Arc', chain: true },
    usdc: { id: 'usdc', label: 'USDC', sub: 'FiatToken v2.2', chain: true },
    factory: { id: 'factory', label: 'FactoryV2', sub: 'Arc', chain: true },
    erc: { id: 'erc', label: 'ERC-8004', sub: 'IdentityRegistry', chain: true },
    account: { id: 'account', label: 'AgentAccount', sub: 'Arc', chain: true },
    agent: { id: 'agent', label: 'Agent', sub: 'apps/agent' },
    merchant: { id: 'merchant', label: 'Marchand', sub: 'apps/merchant' },
    shop: { id: 'shop', label: 'Shopify', sub: 'apps/shopify' },
    fac: { id: 'fac', label: 'Facilitator', sub: 'apps/facilitator' },
    reads: { id: 'reads', label: 'Registry + 8004', sub: 'lectures Arc', chain: true },
  };

  var flows = {};

  // ---------------------------------------------------------------- identity, real EUDI wallet
  flows.identity = {
    title: 'Wallet EUDI réel',
    actors: [A.human, A.dash, A.issuer, A.verifier, A.wallet, A.registry],
    steps: [
      {
        f: 'dash', t: 'human', l: 'signMessage (EIP-191)', title: 'L’humain signe un message gratuit',
        file: 'apps/web/lib/issuer.ts · startSession()',
        body: `<p>Clic sur <b>Verify with EU wallet</b>. MetaMask demande une signature <code>personal_sign</code>. Aucune transaction, aucun gas.</p><p>Le message prouve que la personne contrôle l'adresse à attester. Sans lui, n'importe qui pourrait faire attester l'adresse d'un autre.</p>`,
        code: `attestationMessage(human, issuedAt)
<span class="c">// "Vouch attestation for 0x98Cc...6054 at 1765200000"</span>`,
      },
      {
        f: 'dash', t: 'issuer', l: 'POST /sessions', title: 'Ouverture d’une session de vérification',
        file: 'apps/issuer/src/app.ts · signedByHuman()',
        body: `<p>L'issuer vérifie la signature avec <code>verifyMessage</code>. Le message doit avoir moins de 300 s (<code>MAX_AGE_S</code>) et au plus 60 s d'avance (<code>MAX_SKEW_S</code>). Sinon: <b>401</b> <code>bad or stale human signature</code>.</p>`,
        code: `POST /sessions
{ "human": "0x98Cc...6054", "issuedAt": 1765200000, "signature": "0x..." }`,
      },
      {
        f: 'issuer', t: 'verifier', l: 'POST /ui/presentations', title: 'L’issuer crée la requête OpenID4VP',
        file: 'apps/issuer/src/eudi.ts · buildPresentationRequest()',
        body: `<p>L'issuer demande au verifier de référence de l'UE de préparer une présentation. La requête DCQL ne demande que deux claims du PID: <code>birthdate</code> et <code>nationalities</code>.</p><p><code>issuer_chain</code> contient les CA de test de l'UE, plus celle de notre émetteur de test (<code>EUDIW_EXTRA_ISSUER_CA</code>).</p>`,
        code: `{
  "dcql_query": { "credentials": [{
    "id": "pid", "format": "dc+sd-jwt",
    "meta": { "vct_values": ["urn:eudi:pid:1"] },
    "claims": [{ "path": ["birthdate"] }, { "path": ["nationalities"] }]
  }]},
  "nonce": "&lt;16 octets aléatoires&gt;",
  "jar_mode": "by_reference", "request_uri_method": "get",
  "response_mode": "direct_post.jwt", "profile": "openid4vp",
  "intended_use_id": "TEST-01",
  "issuer_chain": "-----BEGIN CERTIFICATE-----..."
}`,
      },
      {
        f: 'verifier', t: 'issuer', l: 'transaction_id, request_uri', k: 'ret', title: 'Le verifier répond',
        file: 'apps/issuer/src/eudi.ts · createTransaction()',
        body: `<p>Le verifier garde la requête et renvoie <code>transaction_id</code>, <code>client_id</code> et <code>request_uri</code>. L'issuer garde le <code>transaction_id</code> en mémoire, lié à l'adresse de l’humain.</p>`,
      },
      {
        f: 'issuer', t: 'dash', l: '201 { id, link, mode }', k: 'ret', title: 'Le dashboard affiche le QR',
        file: 'apps/issuer/src/sessions.ts · create()',
        body: `<p>Le lien est un deep link de wallet. Le schéma par défaut est <code>eudi-openid4vp</code>; <code>WALLET_SCHEME=openid4vp</code> pour Paradym. Le dashboard dessine le QR et le bouton <b>Open in wallet on this device</b>.</p>`,
        code: `eudi-openid4vp://?client_id=...&amp;request_uri=https://verifier-backend.eudiw.dev/...&amp;request_uri_method=get`,
      },
      {
        f: 'wallet', t: 'verifier', l: 'GET request_uri', title: 'Le wallet récupère la requête',
        body: `<p>Le téléphone scanne le QR. Le wallet télécharge l'objet de requête signé (JAR). Le verifier note l'événement <code>Request object retrieved</code>.</p>`,
      },
      {
        f: 'wallet', t: 'wallet', l: 'consentement', title: 'La personne accepte de partager deux champs',
        body: `<p>Le wallet montre ce qui est demandé: date de naissance et nationalités. Grâce au SD-JWT, il ne révèle que ces disclosures. Le nom, l'adresse et le reste du PID ne sortent pas du téléphone.</p>`,
      },
      {
        f: 'wallet', t: 'verifier', l: 'vp_token (direct_post.jwt)', title: 'Le wallet envoie la présentation',
        body: `<p>Le verifier de l'UE vérifie la signature de l'émetteur du PID (chaîne x5c vers <code>issuer_chain</code>), le lien avec la clé du wallet (holder binding) et le nonce. Événement: <code>Wallet response posted</code>.</p>`,
      },
      {
        f: 'dash', t: 'issuer', l: 'GET /sessions/:id (2 s)', title: 'Le dashboard interroge l’issuer',
        file: 'apps/web/components/identity-card.tsx',
        body: `<p>Toutes les 2 secondes. Côté issuer, <code>get()</code> ne lance qu'un poll à la fois par session (<code>s.work</code>), pour qu'un humain ne soit attesté qu'une fois.</p>`,
      },
      {
        f: 'issuer', t: 'verifier', l: 'GET /events puis le résultat', title: 'L’issuer lit le résultat',
        file: 'apps/issuer/src/eudi.ts · pollTransaction()',
        body: `<p>D'abord <code>/ui/presentations/{id}/events</code>. Si le dernier événement du wallet est <code>Wallet response posted</code>, alors <code>/ui/presentations/{id}</code> qui contient le <code>vp_token</code>. Tout autre événement du wallet donne <code>rejected</code>.</p>`,
      },
      {
        f: 'issuer', t: 'issuer', l: 'readClaims + derivePredicates', title: 'Des claims aux prédicats',
        file: 'apps/issuer/src/predicates.ts',
        body: `<p><code>resolveSdJwt</code> ne garde que les disclosures dont le digest figure dans le payload signé. Puis:</p><ul class="tight"><li><code>over18</code> = <code>"true"</code> ou <code>"false"</code> (<code>isOver18</code>, en UTC, le 29 février compte au 1er mars)</li><li><code>region</code> = <code>"EU"</code> si une nationalité est dans les 27 pays de l'UE, sinon <code>"NON_EU"</code></li></ul><p>La date de naissance et le pays sont ensuite oubliés: jamais stockés, loggés ni renvoyés.</p>`,
      },
      {
        f: 'issuer', t: 'issuer', l: 'buildAttributeTree', title: 'Arbre de Merkle salé',
        file: 'packages/core/src/index.ts',
        body: `<p>Un sel aléatoire de 32 octets par attribut. Chaque ligne <code>[human, key, value, salt]</code> devient une feuille d'un <code>StandardMerkleTree</code> d'OpenZeppelin. Seule la racine part on-chain.</p>`,
        code: `rows  = [[human, "over18", "true", salt1], [human, "region", "EU", salt2]]
types = ["address", "string", "string", "bytes32"]`,
      },
      {
        f: 'issuer', t: 'registry', l: 'attest(human, root, expiresAt)', k: 'chainc', title: 'La racine est écrite sur Arc',
        file: 'apps/issuer/src/registry.ts · viemWriter()',
        body: `<p>Transaction signée par la clé de l'issuer, qui paie le gas. <code>expiresAt</code> = maintenant + 30 jours (<code>ATTESTATION_TTL_S</code>). Le contrat écrase l'ancienne attestation et remet <code>revoked</code> à false. Event <code>Attested(human, root, expiresAt)</code>.</p>`,
        state: '<span class="b b-chain">1 transaction de l’issuer</span>',
      },
      {
        f: 'issuer', t: 'dash', l: 'verified { root, disclosures, attestTx }', k: 'ret ok', title: 'Le dashboard enregistre l’identité',
        file: 'apps/web/lib/issuer.ts · toIdentity()',
        body: `<p>Le dashboard recalcule lui-même chaque feuille avec <code>leafHash(human, d)</code>: il ne fait pas confiance aux feuilles de l'issuer. Il garde tout dans le <code>localStorage</code> sous <code>vouch:&lt;adresse&gt;:identity</code>.</p><p>L'écran affiche <b>Over 18: Yes</b>, <b>EU region: Yes</b> et le badge <b>Verified with EUDI</b>.</p>`,
        state: '<span class="b b-ok">identité prête</span>',
      },
    ],
  };

  // ---------------------------------------------------------------- identity, demo mode
  flows.demoid = {
    title: 'Identité démo',
    actors: [A.human, A.dash, A.issuer, A.registry],
    steps: [
      {
        f: 'dash', t: 'human', l: 'signMessage (EIP-191)', title: 'Même signature gratuite',
        file: 'apps/web/lib/issuer.ts · startSession(human, true)',
        body: `<p>Clic sur <b>No EUDI wallet? Use a demo identity</b>. La signature est la même que pour le vrai wallet.</p>`,
      },
      {
        f: 'dash', t: 'issuer', l: 'POST /sessions { mode: "demo" }', title: 'Session démo',
        file: 'apps/issuer/src/app.ts',
        body: `<p>Si l'issuer tourne en <code>IDENTITY_MODE=live</code>, <code>mode: "demo"</code> route vers les sessions démo (désactivables avec <code>ALLOW_DEMO=false</code>). En <code>IDENTITY_MODE=mock</code>, tout est démo.</p>`,
      },
      {
        f: 'issuer', t: 'dash', l: '201 { id, link, mode: "mock" }', k: 'ret', title: 'Un faux lien',
        file: 'apps/issuer/src/verifier.ts · createMockVerifier()',
        body: `<p>Le lien pointe vers <code>demo-issuer.vouch.invalid</code>: un domaine qui ne peut pas exister. Le QR s'affiche mais il n'y a rien à scanner.</p>`,
      },
      {
        f: 'dash', t: 'issuer', l: 'GET /sessions/:id', title: 'Attente de 3 secondes',
        body: `<p>Le mock répond <code>pending</code> pendant <code>MOCK_DELAY_MS</code> = 3 000 ms, puis <code>verified</code>.</p>`,
      },
      {
        f: 'issuer', t: 'issuer', l: 'MOCK_CLAIMS', title: 'Identité de test fixe',
        body: `<p><code>MOCK_CLAIMS = { birthdate: "1994-03-12", countries: ["FR"] }</code>. Ce n'est pas une vraie personne. Les mêmes fonctions donnent <code>over18 = "true"</code> et <code>region = "EU"</code>.</p>`,
      },
      {
        f: 'issuer', t: 'registry', l: 'attest(human, root, expiresAt)', k: 'chainc', title: 'Racine on-chain, comme en vrai',
        body: `<p>La suite est identique: arbre salé, racine, <code>attest</code> avec la clé de l'issuer. Le contrat ne sait pas si l'identité était démo.</p>`,
      },
      {
        f: 'issuer', t: 'dash', l: 'verified', k: 'ret ok', title: 'Badge Demo identity',
        body: `<p><code>toIdentity(human, view, session.mode === "mock")</code> marque l'identité comme démo. Le badge affiche <b>Demo identity</b>, pour rester honnête à l'écran.</p>`,
      },
    ],
  };

  // ---------------------------------------------------------------- one transaction setup (V2)
  flows.setup = {
    title: 'Create agent (V2)',
    actors: [A.human, A.dash, A.usdc, A.factory, A.erc, A.account],
    steps: [
      {
        f: 'dash', t: 'usdc', l: 'nonces(human)', title: 'Lecture du nonce de permit',
        file: 'apps/web/lib/account.ts · setupAgent()',
        body: `<p>Clic sur <b>Create agent</b>. Le dashboard lit le nonce EIP-2612 de l’humain sur USDC. Simple lecture, gratuite.</p>`,
      },
      {
        f: 'dash', t: 'human', l: 'signTypedData Permit', title: 'Signature du permit (gratuite)',
        body: `<p>MetaMask affiche une signature typée EIP-712, pas une transaction. Elle autorise la factory à prendre <code>amount</code> USDC chez l’humain, avant <code>deadline</code> (maintenant + 900 s).</p>`,
        code: `domain  = { name: "USDC", version: "2", chainId: 5042002,
            verifyingContract: 0x3600...0000 }
Permit  = { owner: human, spender: FactoryV2, value: 2000000,
            nonce, deadline }`,
      },
      {
        f: 'human', t: 'factory', l: 'setup(signer, p, leaves, uri, amount, deadline, v, r, s)', title: 'La seule transaction',
        file: 'contracts/src/AgentAccountFactoryV2.sol',
        body: `<p>MetaMask demande de confirmer <b>une</b> transaction vers <code>AgentAccountFactoryV2.setup</code>. Les arguments:</p><ul class="tight"><li><code>signer</code>: l'adresse de la clé de l'agent (champ Agent signer)</li><li><code>p</code>: <code>Policy { perTxCap, budget, expiresAt, payees }</code></li><li><code>leaves</code>: les hash des attributs cochés</li><li><code>uri</code>: <code>data:application/json;base64,{"name":"Vouch agent"}</code></li><li><code>amount</code>, <code>deadline</code>, <code>v, r, s</code>: le permit</li></ul>`,
        state: '<span class="b b-chain">1 transaction de l’humain</span>',
      },
      {
        f: 'factory', t: 'erc', l: 'register(agentURI)', k: 'chainc', title: 'Création de l’identité ERC-8004',
        body: `<p>Le registre mint le NFT d'agent à la factory et renvoie <code>agentId</code>. La factory l'accepte dans <code>onERC721Received</code> seulement si l'appel vient du registre et que l'opérateur est elle-même. Sinon <code>NotOwnMint()</code>.</p>`,
      },
      {
        f: 'factory', t: 'account', l: 'new AgentAccountV2(...)', k: 'chainc', title: 'Déploiement du compte',
        file: 'contracts/src/AgentAccountV2.sol',
        body: `<p>Constructeur: <code>owner = msg.sender</code> (l’humain), <code>signer</code>, policy, <code>delegated[leaf] = true</code> pour chaque feuille. V2 ajoute <code>agentId</code> et <code>funded = amount</code> dès la création.</p>`,
      },
      {
        f: 'factory', t: 'usdc', l: 'permit(human, factory, amount, ...)', k: 'chainc', title: 'Le permit est consommé',
        body: `<p>Appel dans un <code>try/catch</code>: un permit déjà utilisé par quelqu'un d'autre (front-run) ou une allowance existante ne bloquent pas le setup.</p>`,
      },
      {
        f: 'factory', t: 'usdc', l: 'transferFrom(human → account)', k: 'chainc', title: 'Le compte est financé',
        body: `<p><code>safeTransferFrom(msg.sender, account, amount)</code>. Les USDC vont directement de l’humain au compte. Ils ne transitent pas par la factory.</p>`,
      },
      {
        f: 'factory', t: 'erc', l: 'setMetadata(agentId, "vouch.account", ...)', k: 'chainc', title: 'L’identité pointe vers le compte',
        body: `<p>Valeur: <code>abi.encode(account)</code>. Le facilitator vérifiera ce lien à chaque paiement.</p>`,
      },
      {
        f: 'factory', t: 'erc', l: 'transferFrom(factory → human, agentId)', k: 'chainc', title: 'Le NFT revient à l’humain',
        body: `<p>L'identité de l'agent appartient à l’humain, pas à Vouch ni à la factory.</p>`,
      },
      {
        f: 'factory', t: 'factory', l: 'AccountCreated + AgentSetUp', title: 'Events',
        body: `<p><code>AccountCreated(owner, account, signer)</code> et <code>AgentSetUp(account, agentId)</code>.</p>`,
      },
      {
        f: 'factory', t: 'dash', l: 'reçu: AgentSetUp', k: 'ret ok', title: 'Le dashboard affiche l’agent',
        file: 'apps/web/components/agent-card.tsx',
        body: `<p>Le dashboard lit <code>AgentSetUp</code> dans le reçu, enregistre <code>{ account, signer, agentId, delegatedKeys, funded }</code> dans le <code>localStorage</code> et coche les trois lignes: <b>Account created</b>, <b>Funded 2 USDC</b>, <b>ERC-8004 identity #N</b>. Message: <b>Agent #N is ready</b>.</p>`,
        state: '<span class="b b-ok">agent prêt</span>',
      },
    ],
  };

  // ---------------------------------------------------------------- x402 payment, accepted
  var pay = [
    {
      f: 'agent', t: 'merchant', l: 'GET /api/brief', title: 'L’agent demande la ressource',
      file: 'apps/agent/src/pay.ts',
      body: `<p><code>wrapFetchWithPayment(fetch, client)</code> fait une requête normale. Le client x402 a le schéma <code>exact</code> sur <code>eip155:5042002</code>, l'extension <code>vouch</code> et <code>setSpendControls(false)</code>: c'est le contrat qui limite, pas le client.</p>`,
    },
    {
      f: 'merchant', t: 'agent', l: '402 + PAYMENT-REQUIRED', k: 'ret', title: 'Le marchand donne ses conditions',
      file: 'apps/merchant/src/app.ts · paidRoute()',
      body: `<p><code>paymentMiddleware</code> répond <b>402</b>. L'en-tête <code>PAYMENT-REQUIRED</code> contient ce JSON en base64. <code>accepts[].extra.vouch</code> fait foi.</p>`,
      code: `{
  "x402Version": 2,
  "accepts": [{
    "scheme": "exact", "network": "eip155:5042002",
    "amount": "5000000",
    "asset": "0x3600000000000000000000000000000000000000",
    "payTo": "0x7c9E...9e34", "maxTimeoutSeconds": 300,
    "extra": { "name": "USDC", "version": "2",
               <span class="h">"vouch": { "requiredAttributes": { "region": "EU" } }</span> }
  }],
  "extensions": { "vouch": { "requiredAttributes": { "region": "EU" } } }
}`,
    },
    {
      f: 'agent', t: 'agent', l: 'signTypedData + wrapSignature', title: 'La clé de l’agent signe',
      file: 'apps/agent/src/signer.ts · agentSigner()',
      body: `<p>Pour x402, l'adresse du payeur est le <b>AgentAccount</b>, pas la clé. Le signer refuse tout sauf <code>TransferWithAuthorization</code> sur USDC. Il reconstruit le message avec <code>from = account</code>, signe avec la clé de l'agent, puis emballe la signature.</p>`,
      code: `sig = agent.signTypedData(transferTypedData(account, auth))
return wrapSignature(auth, sig)
<span class="c">// abi.encode(to, value, validAfter, validBefore, nonce, sig)</span>`,
    },
    {
      f: 'agent', t: 'agent', l: 'enrichPaymentPayload', title: 'Divulgation minimale',
      file: 'apps/agent/src/extension.ts · vouchExtension()',
      body: `<p>L'extension lit les attributs requis et ne joint que ceux-là. Ici seul <code>region</code> est demandé: le marchand n'apprend jamais <code>over18</code>.</p>`,
    },
    {
      f: 'agent', t: 'merchant', l: 'GET + PAYMENT-SIGNATURE', title: 'L’agent rejoue avec le paiement',
      body: `<p>Même requête, avec l'en-tête <code>PAYMENT-SIGNATURE</code> (base64 du <code>PaymentPayload</code>).</p>`,
      code: `{
  "x402Version": 2, "accepted": { ...l'offre choisie... },
  "payload": {
    "authorization": { "from": "&lt;AgentAccount&gt;", "to": "0x7c9E...9e34",
      "value": "5000000", "validAfter": "...", "validBefore": "...", "nonce": "0x..." },
    "signature": "0x&lt;320 octets: autorisation + signature 65 octets&gt;"
  },
  <span class="h">"extensions": { "vouch": { "agentId": "898443",
    "disclosures": [{ "key": "region", "value": "EU", "salt": "0x...", "proof": ["0x..."] }] } }</span>
}`,
    },
    {
      f: 'merchant', t: 'fac', l: 'POST /verify', title: 'Le marchand demande une vérification',
      file: 'apps/facilitator/src/index.ts',
      body: `<p>Corps: <code>{ paymentPayload, paymentRequirements }</code>. Le marchand envoie <b>ses propres</b> exigences: l'agent ne peut pas retirer <code>region</code> de la liste.</p>`,
    },
    {
      f: 'fac', t: 'fac', l: 'onBeforeVerify: vouchInput', title: 'Le hook Vouch démarre',
      file: 'apps/facilitator/src/vouch.ts · vouchInput()',
      body: `<p>Si aucun côté ne parle Vouch, paiement x402 normal. Sinon: Permit2 refusé, autorisation EIP-3009 obligatoire, <code>to</code> doit égaler <code>payTo</code>, <code>value</code> doit égaler le prix.</p>`,
    },
    {
      f: 'fac', t: 'account', l: 'check(to, value, validBefore) → 0', k: 'chainc', title: 'Policy du compte',
      file: 'apps/facilitator/src/reads.ts',
      body: `<p>Avant tout, <code>isFactoryAccount</code>: le payeur doit être une adresse CREATE d'une factory Vouch. Puis lecture de <code>check()</code>. <code>0</code> = <span class="reason okc">OK</span>.</p>`,
    },
    {
      f: 'fac', t: 'reads', l: 'ownerOf, getMetadata, attestationOf', k: 'chainc', title: 'Identité et attestation',
      body: `<p><code>owner()</code> et <code>agentId()</code> sur le compte, <code>ownerOf(agentId)</code> et <code>getMetadata(agentId, "vouch.account")</code> sur ERC-8004, <code>attestationOf(owner)</code> sur VouchRegistry. Tout est en lecture.</p>`,
    },
    {
      f: 'fac', t: 'fac', l: 'verifyDisclosure + delegated(leaf)', title: 'Attributs',
      body: `<p>Pour <code>region = "EU"</code>: la preuve doit remonter à la racine on-chain, et la feuille doit être <code>delegated</code> par le compte.</p>`,
    },
    {
      f: 'fac', t: 'account', l: 'isValidSignature(digest, sig)', k: 'chainc', title: 'Vérification x402 standard',
      file: '@x402/evm exact · verifyEIP3009()',
      body: `<p>Le hook est passé. Le schéma <code>exact</code> standard reprend: le payeur a du code, donc il appelle <code>isValidSignature</code> (ERC-1271) en lecture. Puis destinataire, <code>validBefore</code> au moins 6 s dans le futur, montant, et une simulation de <code>transferWithAuthorization</code>.</p>`,
    },
    {
      f: 'fac', t: 'merchant', l: '{ isValid: true }', k: 'ret ok', title: 'Paiement valide',
      body: `<p>Rien n'est encore sur la chaîne.</p>`,
    },
    {
      f: 'merchant', t: 'merchant', l: 'handler /api/brief', title: 'Le marchand prépare la réponse',
      body: `<p>Le middleware Express x402 exécute la route et garde la réponse en tampon. Elle ne partira qu'après le règlement.</p>`,
    },
    {
      f: 'merchant', t: 'fac', l: 'POST /settle', title: 'Le marchand demande le règlement',
      body: `<p>Même corps que <code>/verify</code>.</p>`,
    },
    {
      f: 'fac', t: 'fac', l: 'onBeforeSettle: mêmes contrôles', title: 'On recontrôle tout',
      body: `<p><code>vouchGate</code> est branché sur les deux hooks. L'état peut changer entre verify et settle: révocation, retrait, autre paiement.</p>`,
    },
    {
      f: 'fac', t: 'usdc', l: 'transferWithAuthorization(..., bytes)', k: 'chainc', title: 'Le facilitator soumet la transaction',
      file: '@x402/evm · executeTransferWithAuthorization()',
      body: `<p>La signature ne fait pas 65 octets, donc x402 choisit la variante <code>bytes</code> de USDC au lieu de <code>(v, r, s)</code>. Le facilitator paie le gas en USDC. L'agent n'envoie jamais de transaction.</p>`,
      code: `transferWithAuthorization(from = AgentAccount, to = marchand,
  value = 5000000, validAfter, validBefore, nonce, bytes signature)`,
    },
    {
      f: 'usdc', t: 'account', l: 'isValidSignature(hash, sig)', k: 'chainc', title: 'USDC demande au compte',
      file: 'contracts/src/AgentAccount.sol',
      body: `<p><code>from</code> est un contrat, donc USDC appelle ERC-1271. Le compte décode, reconstruit le digest, vérifie la clé de l'agent et relance <code>check()</code>. Cette fois c'est on-chain, au moment exact du transfert.</p>`,
    },
    {
      f: 'account', t: 'usdc', l: '0x1626ba7e', k: 'ret ok', title: 'Signature acceptée',
      body: `<p>USDC marque le nonce comme utilisé, déplace 5 USDC du compte vers le marchand, émet <code>AuthorizationUsed</code> et <code>Transfer</code>. Le solde du compte baisse, donc <code>spent()</code> monte de 5.</p>`,
      state: '<span class="b b-chain">tx 0xb977...a4f5</span>',
    },
    {
      f: 'fac', t: 'merchant', l: '{ success, transaction }', k: 'ret ok', title: 'Règlement confirmé',
      body: `<p>x402 vérifie l'event <code>Transfer</code> du reçu. <code>onAfterSettle</code> enregistre la ligne <b>paid</b> avec le hash dans <code>/activity</code>.</p>`,
    },
    {
      f: 'merchant', t: 'agent', l: '200 + PAYMENT-RESPONSE', k: 'ret ok', title: 'L’agent reçoit la ressource',
      file: 'apps/agent/src/outcome.ts',
      body: `<p>Corps JSON de la ressource et en-tête <code>PAYMENT-RESPONSE</code> avec le hash. Le terminal affiche <code>status: 200</code>, <code>paid: yes</code> et le lien explorer.</p>`,
      state: '<span class="b b-ok">payé</span>',
    },
  ];
  flows.pay = { title: 'Payé (5 USDC)', actors: [A.agent, A.merchant, A.fac, A.account, A.reads, A.usdc], steps: pay };

  // ---------------------------------------------------------------- refused by the policy
  flows.refuse = {
    title: 'Refusé OVER_PER_TX_CAP',
    actors: [A.agent, A.merchant, A.fac, A.account, A.usdc],
    steps: [
      { f: 'agent', t: 'merchant', l: 'GET /api/report', title: 'Une ressource à 20 USDC', file: 'apps/merchant/src/app.ts',
        body: `<p><code>paidRoute(20, "Demo full report", EU, payTo)</code>. La policy plafonne un paiement à 10 USDC.</p>` },
      { f: 'merchant', t: 'agent', l: '402, amount 20000000', k: 'ret', title: 'Conditions', body: `<p>Même forme qu'avant, avec <code>"amount": "20000000"</code>.</p>` },
      { f: 'agent', t: 'agent', l: 'signe quand même', title: 'L’agent ne se limite pas',
        body: `<p><code>setSpendControls(false)</code>: le client signe. On veut montrer que la limite tient même si l'agent est compromis ou mal codé.</p>` },
      { f: 'agent', t: 'merchant', l: 'PAYMENT-SIGNATURE', title: 'Paiement envoyé', body: `<p>Autorisation de 20 USDC signée par la clé de l'agent.</p>` },
      { f: 'merchant', t: 'fac', l: 'POST /verify', title: 'Vérification', body: `<p>Le marchand transmet.</p>` },
      { f: 'fac', t: 'account', l: 'check(...) → 4', k: 'chainc ko', title: 'La policy dit non',
        body: `<p><code>value &gt; _policy.perTxCap</code> donc <code>check()</code> renvoie <code>4</code>.</p>`, state: '<span class="reason">OVER_PER_TX_CAP</span>' },
      { f: 'fac', t: 'fac', l: 'abort vouch:OVER_PER_TX_CAP', k: 'ko', title: 'Le hook arrête tout', file: 'apps/facilitator/src/index.ts · vouchGate()',
        body: `<p><code>{ abort: true, reason: "vouch:OVER_PER_TX_CAP" }</code>. La ligne <b>refused</b> est ajoutée à <code>/activity</code>. Le schéma exact n'est même pas appelé.</p>` },
      { f: 'fac', t: 'merchant', l: 'isValid: false', k: 'ret ko', title: 'Réponse négative',
        code: `{ "isValid": false, "invalidReason": "vouch:OVER_PER_TX_CAP",
  "invalidMessage": "account policy refused: OVER_PER_TX_CAP" }` },
      { f: 'merchant', t: 'agent', l: '402, aucune transaction', k: 'ret ko', title: 'Refus avec la raison', file: 'apps/agent/src/outcome.ts',
        body: `<p>Le terminal affiche <code>paid: no</code> et <code>vouch reason: OVER_PER_TX_CAP</code>. Rien sur la chaîne, aucun gas dépensé.</p>`, state: '<span class="b b-ko">refusé, 0 transaction</span>' },
    ],
  };

  // ---------------------------------------------------------------- refused: attribute not delegated
  flows.nodeleg = {
    title: 'Refusé MISSING_ATTRIBUTE',
    actors: [A.agent, A.shop, A.fac, A.account, A.reads],
    steps: [
      { f: 'agent', t: 'shop', l: 'GET /x402/buy?variant=<vin>', title: 'AGENT_NODELEG veut le vin', file: 'apps/shopify/src/app.ts',
        body: `<p><code>npm run pay -- ".../x402/buy?variant=..." --as AGENT_NODELEG</code>. Cet agent n'a reçu que <code>region</code>.</p>` },
      { f: 'shop', t: 'agent', l: '402, vouch { over18: "true" }', k: 'ret', title: 'Le produit exige over18',
        body: `<p>Le service lit le metafield <code>vouch.attributes</code> du produit: <code>{"over18":"true"}</code>.</p>` },
      { f: 'agent', t: 'shop', l: 'PAYMENT-SIGNATURE, disclosures: []', title: 'Rien à montrer',
        body: `<p>Le bundle de AGENT_NODELEG ne contient pas la disclosure <code>over18</code>. L'extension filtre sur les clés demandées: la liste est vide.</p>` },
      { f: 'shop', t: 'fac', l: 'POST /verify', title: 'Vérification', body: `<p><code>x402.verifyPayment(payload, accepted)</code>.</p>` },
      { f: 'fac', t: 'account', l: 'check → 0', k: 'chainc', title: 'Policy OK', body: `<p>Montant 3 USDC, payee autorisé, pas révoqué.</p>` },
      { f: 'fac', t: 'reads', l: 'identité, attestation OK', k: 'chainc', title: 'Identité OK', body: `<p>Le NFT appartient bien à l’humain, l'attestation existe.</p>` },
      { f: 'fac', t: 'fac', l: 'no disclosure for over18=true', k: 'ko', title: 'Attribut manquant', file: 'apps/facilitator/src/vouch.ts',
        body: `<p>Même si l'agent avait volé la disclosure (sel et preuve), le compte répondrait <code>delegated(leaf) = false</code> et le refus serait <code>over18 not delegated</code>.</p>`, state: '<span class="reason">MISSING_ATTRIBUTE</span>' },
      { f: 'fac', t: 'shop', l: 'isValid: false', k: 'ret ko', title: 'Refus', body: `<p>Le service renvoie un 402 avec l'erreur. Aucune commande Shopify, aucune transaction.</p>`, state: '<span class="b b-ko">refusé, 0 transaction</span>' },
    ],
  };

  // ---------------------------------------------------------------- bypass
  flows.bypass = {
    title: 'Contournement direct',
    actors: [A.agent, A.usdc, A.account],
    colW: 200,
    steps: [
      { f: 'agent', t: 'agent', l: 'signe 1 USDC pour le marchand', title: 'On saute le facilitator', file: 'apps/agent/src/bypass.ts',
        body: `<p>Scène 7. L'agent vient d'être révoqué. Il signe quand même une autorisation et l'emballe avec <code>wrapSignature</code>, exactement comme d'habitude.</p>` },
      { f: 'agent', t: 'usdc', l: 'transferWithAuthorization(..., bytes)', k: 'chainc', title: 'Appel direct au contrat USDC',
        body: `<p>Aucun service Vouch dans la boucle. Le script simule d'abord, puis envoie avec <code>--send</code> et un gas fixe (200 000) pour que le revert soit visible sur l'explorer. Le gas est payé avec la clé du facilitator, car l'agent ne détient pas de gas.</p>` },
      { f: 'usdc', t: 'account', l: 'isValidSignature(hash, sig)', k: 'chainc', title: 'USDC demande au compte', body: `<p>Toujours la même question ERC-1271.</p>` },
      { f: 'account', t: 'account', l: 'check() → 1 REVOKED', k: 'ko', title: 'La policy est dans le contrat',
        body: `<p>La signature est bonne et le digest aussi. Mais <code>check()</code> renvoie <code>REVOKED</code>.</p>`, state: '<span class="reason">REVOKED</span>' },
      { f: 'account', t: 'usdc', l: '0xffffffff', k: 'ret ko', title: 'Signature refusée', body: `<p>Le compte ne revert pas: il renvoie la valeur d'échec.</p>` },
      { f: 'usdc', t: 'agent', l: 'revert "FiatTokenV2: invalid signature"', k: 'ret ko', title: 'Transaction annulée on-chain',
        body: `<p>Visible sur l'explorer: tx <a href="https://explorer.testnet.arc.io/tx/0xaeb866c4fccee02a4bffe03f64a517c5dc83ded261eb5fdee7ff31d2efc2da5f" target="_blank" rel="noreferrer">0xaeb8...a5f</a>, statut reverted. Aucun USDC n'a bougé.</p>`, state: '<span class="b b-ko">revert on-chain</span>' },
    ],
  };

  window.VOUCH_FLOWS = flows;
})();
