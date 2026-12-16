// =========================================================================
// BRIGADA BOXER - Documentos da Empresa (Atestado e Certificado da Brigada, AVCB)
// =========================================================================
const TIPOS_EMPRESA = [
  { tipo: "Atestado da Brigada", icone: "📜", sub: "Atestado de Brigada de Incêndio da empresa", numero: "Nº do atestado" },
  { tipo: "Certificado da Brigada", icone: "🎓", sub: "Certificado de treinamento da brigada (intermediário e avançado)", numero: "Nº / turma" },
  { tipo: "AVCB", icone: "🏛️", sub: "Auto de Vistoria do Corpo de Bombeiros", numero: "Nº do AVCB" },
];
let docsEmpresa = [];

document.addEventListener("DOMContentLoaded", async () => {
  mostrarAvisoConfiguracao();
  if (typeof acessoPronto !== "undefined") await acessoPronto;
  await carregarEmpresa();
});

async function carregarEmpresa() {
  if (!CONFIGURADO) return;
  const { data, error } = await supabaseClient.from("documentos_empresa").select("*").order("data_emissao", { ascending: false, nullsFirst: false }).order("created_at", { ascending: false });
  if (error) {
    console.error(error);
    return showToast("Não foi possível carregar os documentos: " + error.message, "error");
  }
  docsEmpresa = data || [];
  renderEmpresa();
}

function diasPara(iso) {
  if (!iso) return null;
  return Math.round((new Date(iso + "T00:00:00") - new Date(hojeISOLocal() + "T00:00:00")) / 86400000);
}
function seloValidade(d) {
  const n = diasPara(d.data_validade);
  if (n === null) return '<span class="badge badge-muted">Sem validade informada</span>';
  if (n < 0) return `<span class="badge badge-danger">Vencido há ${-n} dia(s)</span>`;
  if (n <= 60) return `<span class="badge badge-warn">Vence em ${n} dia(s)</span>`;
  return '<span class="badge badge-ok">Vigente</span>';
}

function renderEmpresa() {
  const box = document.getElementById("empresa-docs");
  box.innerHTML = TIPOS_EMPRESA.map((t) => {
    const lista = docsEmpresa.filter((d) => d.tipo === t.tipo);
    const atual = lista[0];
    const anteriores = lista.slice(1);
    return `<div class="doc-card">
      <h3>${t.icone} ${escHtml(t.tipo)}</h3>
      <div class="doc-sub">${escHtml(t.sub)}</div>
      ${
        atual
          ? `<div class="doc-atual">
              ${seloValidade(atual)}<br>
              ${atual.titulo ? `<b>${escHtml(atual.titulo)}</b><br>` : ""}
              ${atual.numero ? `${escHtml(t.numero)}: <b>${escHtml(atual.numero)}</b><br>` : ""}
              Emissão: <b>${formatarDataBR(atual.data_emissao) || "-"}</b> · Validade: <b>${formatarDataBR(atual.data_validade) || "-"}</b>
              ${atual.observacoes ? `<div class="small text-muted" style="margin-top:4px;">${escHtml(atual.observacoes)}</div>` : ""}
            </div>`
          : '<div class="doc-atual text-muted">Nenhum documento anexado ainda.</div>'
      }
      ${
        anteriores.length
          ? `<details class="doc-hist"><summary>Histórico (${anteriores.length})</summary><ul>${anteriores
              .map((d) => `<li><a href="${escHtml(d.arquivo_url)}" target="_blank" rel="noopener">${escHtml(d.titulo || t.tipo)}</a> · emissão ${formatarDataBR(d.data_emissao) || "-"} · validade ${formatarDataBR(d.data_validade) || "-"} <button class="btn-mini btn-del-doc" data-id="${d.id}" title="Excluir">🗑</button></li>`)
              .join("")}</ul></details>`
          : ""
      }
      <div class="doc-acoes">
        ${atual ? `<a class="btn btn-outline btn-ver-doc" href="${escHtml(atual.arquivo_url)}" target="_blank" rel="noopener">👁️ Abrir</a>` : ""}
        <button class="btn btn-primary btn-anexar-doc" data-tipo="${escHtml(t.tipo)}">📎 ${atual ? "Anexar nova versão" : "Anexar documento"}</button>
        ${atual ? `<button class="btn btn-secondary btn-editar-doc" data-id="${atual.id}">✏️</button><button class="btn btn-secondary btn-del-doc" data-id="${atual.id}" title="Excluir">🗑</button>` : ""}
      </div>
    </div>`;
  }).join("");
  box.querySelectorAll(".btn-anexar-doc").forEach((b) => b.addEventListener("click", () => abrirFormDoc(b.dataset.tipo)));
  box.querySelectorAll(".btn-editar-doc").forEach((b) => b.addEventListener("click", () => abrirFormDoc(null, b.dataset.id)));
  box.querySelectorAll(".btn-del-doc").forEach((b) => b.addEventListener("click", () => excluirDoc(b.dataset.id)));
}

function abrirFormDoc(tipo, id) {
  if (!acesso.editor) return showToast("Entre como líder para anexar documentos.", "error");
  const d = id ? docsEmpresa.find((x) => x.id === id) : { tipo };
  const t = TIPOS_EMPRESA.find((x) => x.tipo === d.tipo);
  const fundo = document.createElement("div");
  fundo.className = "modal-backdrop";
  fundo.style.display = "flex";
  fundo.innerHTML = `<div class="modal" style="max-width:560px;width:100%;">
    <div class="modal-header"><h3 style="margin:0;">${t.icone} ${id ? "Editar" : "Anexar"} – ${escHtml(d.tipo)}</h3><button class="modal-close" data-fechar>✕</button></div>
    <div class="form-grid">
      <div class="field field-full"><label>Título</label><input type="text" id="de-titulo" value="${escHtml(d.titulo || "")}" placeholder="Ex.: ${escHtml(d.tipo)} 2026" /></div>
      <div class="field"><label>${escHtml(t.numero)}</label><input type="text" id="de-numero" value="${escHtml(d.numero || "")}" /></div>
      <div class="field"><label>Data de emissão</label><input type="date" id="de-emissao" value="${escHtml(d.data_emissao || "")}" /></div>
      <div class="field"><label>Válido até</label><input type="date" id="de-validade" value="${escHtml(d.data_validade || "")}" /></div>
      <div class="field field-full"><label>Arquivo (PDF ou imagem) ${id ? "(enviar outro substitui)" : "*"}</label><input type="file" id="de-arquivo" accept="application/pdf,image/*" /></div>
      <div class="field field-full"><label>Observações</label><textarea id="de-obs" rows="2" placeholder="Empresa que emitiu, carga horária, níveis (intermediário/avançado)...">${escHtml(d.observacoes || "")}</textarea></div>
    </div>
    <div class="row mt-16"><button class="btn btn-primary" id="de-salvar">💾 Salvar</button><button class="btn btn-secondary" data-fechar>Cancelar</button></div>
  </div>`;
  document.body.appendChild(fundo);
  const fechar = () => fundo.remove();
  fundo.querySelectorAll("[data-fechar]").forEach((b) => (b.onclick = fechar));
  fundo.querySelector("#de-emissao").addEventListener("change", (e) => {
    const v = fundo.querySelector("#de-validade");
    if (!v.value && e.target.value && d.tipo !== "AVCB") {
      const x = new Date(e.target.value + "T00:00:00");
      x.setFullYear(x.getFullYear() + 1);
      v.value = x.toISOString().slice(0, 10);
    }
  });
  fundo.querySelector("#de-salvar").onclick = async () => {
    const btn = fundo.querySelector("#de-salvar");
    const file = fundo.querySelector("#de-arquivo").files[0];
    if (!id && !file) return showToast("Escolha o arquivo.", "error");
    btn.disabled = true;
    try {
      const reg = {
        tipo: d.tipo,
        titulo: fundo.querySelector("#de-titulo").value.trim() || null,
        numero: fundo.querySelector("#de-numero").value.trim() || null,
        data_emissao: fundo.querySelector("#de-emissao").value || null,
        data_validade: fundo.querySelector("#de-validade").value || null,
        observacoes: fundo.querySelector("#de-obs").value.trim() || null,
      };
      if (file) {
        reg.arquivo_url = await uploadArquivo(BUCKET_DOCUMENTOS, file, "empresa/");
        reg.arquivo_nome = file.name;
      }
      const r = id ? await supabaseClient.from("documentos_empresa").update(reg).eq("id", id) : await supabaseClient.from("documentos_empresa").insert(reg);
      if (r.error) throw r.error;
      showToast("Documento salvo.", "success");
      fechar();
      await carregarEmpresa();
    } catch (e) {
      console.error(e);
      showToast("Não foi possível salvar: " + (e.message || e), "error");
      btn.disabled = false;
    }
  };
}

async function excluirDoc(id) {
  if (!acesso.editor) return;
  const d = docsEmpresa.find((x) => x.id === id);
  if (!d || !confirm(`Excluir "${d.titulo || d.tipo}"? Essa ação não pode ser desfeita.`)) return;
  const { error } = await supabaseClient.from("documentos_empresa").delete().eq("id", id);
  if (error) return showToast("Não foi possível excluir: " + error.message, "error");
  showToast("Documento excluído.", "success");
  carregarEmpresa();
}
