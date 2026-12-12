# Portfolio redesign — contact delivery behavior

The public portfolio is designed as a standalone, responsive editorial page. This is an original design inspired by the structural clarity of the reference, without copying the reference brand's layout or assets.

The Portfolio editor's two previews remain private to the browser. A project must be approved before it is included in public export. The exported HTML includes approved local media under the existing 14 MB embedding limit; an online public page still requires approved media hosting.

## Contact form
The form is rendered only when the creator has configured a valid business contact email. In browser preview, it is a visual preview only. In a **downloaded HTML**, the form validates fields, then opens the visitor's email client with the project details prefilled. The visitor must still send the message in their email application. It does **not** record inquiries in the Studio or guarantee mail delivery.

A server-connected inquiry form with spam controls, consent and owner-only CRM ingestion remains pending until a dedicated private backend is approved and deployed. Do not claim this frontend-only form is equivalent to a server-received inquiry.

## QA
`node --test tests/portfolio-public.test.mjs` tests responsive markup, HTML escaping, project approval boundaries, inline media references and no false form-delivery states. Visual iOS Safari testing with real uploaded files is still needed.
