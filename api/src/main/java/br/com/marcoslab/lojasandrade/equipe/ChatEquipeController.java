package br.com.marcoslab.lojasandrade.equipe;

import br.com.marcoslab.lojasandrade.equipe.EquipeController.UsuarioRepository;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** Chat interno da equipe: canal geral, conversa direta e grupos, com anexo de foto ou PDF. Qualquer perfil logado lê e escreve. */
@RestController
public class ChatEquipeController {

    @Entity(name = "MensagemEquipe")
    @Table(name = "mensagem_equipe")
    public static class MensagemEquipe {
        @Id
        @GeneratedValue(strategy = GenerationType.IDENTITY)
        private Long id;
        @Column(name = "autor_login", nullable = false)
        private String autorLogin;
        @Column(name = "autor_nome", nullable = false)
        private String autorNome;
        @Column(nullable = false)
        private String texto;
        @Column(name = "criada_em", nullable = false)
        private LocalDateTime criadaEm;
        /** Nulo = canal geral; preenchido = conversa direta com essa pessoa. */
        @Column(name = "destinatario_login")
        private String destinatarioLogin;
        /** Preenchido = mensagem de um grupo. */
        @Column(name = "grupo_id")
        private Long grupoId;
        @Column(name = "anexo_nome")
        private String anexoNome;
        @Column(name = "anexo_tipo")
        private String anexoTipo;
    }

    @Entity(name = "GrupoChat")
    @Table(name = "grupo_chat")
    public static class GrupoChat {
        @Id
        @GeneratedValue(strategy = GenerationType.IDENTITY)
        Long id;
        @Column(nullable = false)
        String nome;
        @Column(name = "criado_por", nullable = false)
        String criadoPor;
        @Column(name = "criado_em", nullable = false)
        LocalDateTime criadoEm;
        @jakarta.persistence.ElementCollection(fetch = jakarta.persistence.FetchType.EAGER)
        @jakarta.persistence.CollectionTable(name = "grupo_chat_membro", joinColumns = @jakarta.persistence.JoinColumn(name = "grupo_id"))
        @Column(name = "login")
        java.util.Set<String> membros = new java.util.HashSet<>();
    }

    @Entity(name = "AnexoEquipe")
    @Table(name = "anexo_equipe")
    public static class AnexoEquipe {
        @Id
        @Column(name = "mensagem_id")
        Long mensagemId;
        @Column(nullable = false)
        byte[] conteudo;
    }

    public interface GrupoRepository extends JpaRepository<GrupoChat, Long> {
        @org.springframework.data.jpa.repository.Query("select g from GrupoChat g join g.membros m where m = :login order by g.nome")
        List<GrupoChat> doMembro(@org.springframework.data.repository.query.Param("login") String login);
    }

    public interface AnexoRepository extends JpaRepository<AnexoEquipe, Long> {
    }

    public interface MensagemEquipeRepository extends JpaRepository<MensagemEquipe, Long> {
        List<MensagemEquipe> findTop200ByDestinatarioLoginIsNullAndGrupoIdIsNullOrderByIdDesc();

        List<MensagemEquipe> findTop200ByDestinatarioLoginIsNullAndGrupoIdIsNullAndIdGreaterThanOrderByIdAsc(Long id);

        List<MensagemEquipe> findTop200ByGrupoIdAndIdGreaterThanOrderByIdDesc(Long grupoId, Long id);

        @org.springframework.data.jpa.repository.Query("select m from MensagemEquipe m where m.id > :depois and "
                + "((m.autorLogin = :eu and m.destinatarioLogin = :outro) or (m.autorLogin = :outro and m.destinatarioLogin = :eu)) order by m.id desc")
        List<MensagemEquipe> direta(@org.springframework.data.repository.query.Param("eu") String eu,
                                    @org.springframework.data.repository.query.Param("outro") String outro,
                                    @org.springframework.data.repository.query.Param("depois") long depois,
                                    org.springframework.data.domain.Pageable pagina);
    }

    public record MensagemDto(Long id, String autorLogin, String autorNome, String texto, LocalDateTime criadaEm, String destinatarioLogin,
                              Long grupoId, String anexoNome, String anexoTipo) {
        static MensagemDto de(MensagemEquipe m) {
            return new MensagemDto(m.id, m.autorLogin, m.autorNome, m.texto, m.criadaEm, m.destinatarioLogin, m.grupoId, m.anexoNome, m.anexoTipo);
        }
    }

    /** {@code para} e {@code grupo} em branco = canal geral. */
    public record NovaMensagem(@NotBlank @Size(max = 2000) String texto, String para, Long grupo) {
    }

    public record NovoGrupo(@NotBlank @Size(max = 60) String nome, @jakarta.validation.constraints.NotEmpty @Size(max = 50) List<String> membros) {
    }

    public record GrupoDto(Long id, String nome, List<Pessoa> membros) {
    }

    static final int MAX_ANEXO = 5 * 1024 * 1024;

    public record Pessoa(String login, String nome) {
    }

    private final MensagemEquipeRepository repo;
    private final UsuarioRepository usuarios;
    private final Clock clock;
    private final String loginDoDono;
    private final Perfil.PerfilRepository perfis;
    private final GrupoRepository grupos;
    private final AnexoRepository anexos;

    public ChatEquipeController(MensagemEquipeRepository repo, UsuarioRepository usuarios, Clock clock, Perfil.PerfilRepository perfis,
                                @org.springframework.beans.factory.annotation.Value("${app.painel.usuario}") String loginDoDono,
                                GrupoRepository grupos, AnexoRepository anexos) {
        this.grupos = grupos;
        this.anexos = anexos;
        this.repo = repo;
        this.usuarios = usuarios;
        this.clock = clock;
        this.loginDoDono = loginDoDono;
        this.perfis = perfis;
    }

    /** Com quem dá para conversar direto: os usuários ativos e o dono, menos eu. */
    @GetMapping("/api/chat-equipe/pessoas")
    public List<Pessoa> pessoas(Authentication quem) {
        List<Pessoa> lista = new ArrayList<>();
        if (!loginDoDono.equals(quem.getName())) lista.add(new Pessoa(loginDoDono, perfis.findById(loginDoDono).map(Perfil::getNome).orElse("Dono da loja")));
        usuarios.findAll(org.springframework.data.domain.Sort.by("nome")).stream()
                .filter(u -> u.isAtivo() && !u.getLogin().equals(quem.getName()) && !u.getLogin().equals(loginDoDono))
                .forEach(u -> lista.add(new Pessoa(u.getLogin(), u.getNome())));
        return lista;
    }

    private String nomeDe(String login) {
        if (login.equals(loginDoDono)) return perfis.findById(login).map(Perfil::getNome).orElse("Dono da loja");
        return perfis.findById(login).map(Perfil::getNome).orElseGet(() -> usuarios.findByLogin(login).map(Usuario::getNome).orElse(login));
    }

    private boolean naEquipe(String login) {
        return login.equals(loginDoDono) || usuarios.findByLogin(login).map(Usuario::isAtivo).orElse(false);
    }

    /** O grupo, se quem pede é membro; senão 404 (não revela que o grupo existe). */
    private GrupoChat grupoDoMembro(Long id, Authentication quem) {
        return grupos.findById(id).filter(g -> g.membros.contains(quem.getName()))
                .orElseThrow(() -> new br.com.marcoslab.lojasandrade.erro.Erros.NaoEncontrado("Grupo não encontrado."));
    }

    private GrupoDto dto(GrupoChat g) {
        return new GrupoDto(g.id, g.nome, g.membros.stream().sorted().map(l -> new Pessoa(l, nomeDe(l))).toList());
    }

    @GetMapping("/api/chat-equipe/grupos")
    public List<GrupoDto> grupos(Authentication quem) {
        return grupos.doMembro(quem.getName()).stream().map(this::dto).toList();
    }

    @PostMapping("/api/chat-equipe/grupos")
    @ResponseStatus(HttpStatus.CREATED)
    public GrupoDto criarGrupo(@Valid @RequestBody NovoGrupo d, Authentication quem) {
        GrupoChat g = new GrupoChat();
        g.nome = d.nome().strip();
        g.criadoPor = quem.getName();
        g.criadoEm = LocalDateTime.now(clock);
        for (String l : d.membros()) {
            if (l == null || !naEquipe(l.strip())) throw new br.com.marcoslab.lojasandrade.erro.Erros.NaoEncontrado("Pessoa não encontrada na equipe.");
            g.membros.add(l.strip());
        }
        g.membros.add(quem.getName());
        return dto(grupos.save(g));
    }

    /** Sair do grupo; o último a sair apaga o grupo e as mensagens. */
    @org.springframework.web.bind.annotation.DeleteMapping("/api/chat-equipe/grupos/{id}/membros/eu")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void sair(@org.springframework.web.bind.annotation.PathVariable Long id, Authentication quem) {
        GrupoChat g = grupoDoMembro(id, quem);
        g.membros.remove(quem.getName());
        if (g.membros.isEmpty()) grupos.delete(g); else grupos.save(g);
    }

    /** As últimas 200 mensagens, da mais antiga à mais nova; com {@code depois}, só as que chegaram depois desse id. */
    @GetMapping("/api/chat-equipe")
    public List<MensagemDto> listar(@RequestParam(defaultValue = "0") long depois, @RequestParam(required = false) String com,
                                    @RequestParam(required = false) Long grupo, Authentication quem) {
        List<MensagemEquipe> ms;
        if (grupo != null) {
            grupoDoMembro(grupo, quem);
            ms = new ArrayList<>(repo.findTop200ByGrupoIdAndIdGreaterThanOrderByIdDesc(grupo, depois));
            Collections.reverse(ms);
        } else if (com != null && !com.isBlank()) {
            ms = new ArrayList<>(repo.direta(quem.getName(), com, depois, org.springframework.data.domain.PageRequest.of(0, 200)));
            Collections.reverse(ms);
        } else if (depois > 0) {
            ms = repo.findTop200ByDestinatarioLoginIsNullAndGrupoIdIsNullAndIdGreaterThanOrderByIdAsc(depois);
        } else {
            ms = new ArrayList<>(repo.findTop200ByDestinatarioLoginIsNullAndGrupoIdIsNullOrderByIdDesc());
            Collections.reverse(ms);
        }
        return ms.stream().map(MensagemDto::de).toList();
    }

    @PostMapping("/api/chat-equipe")
    @ResponseStatus(HttpStatus.CREATED)
    public MensagemDto enviar(@Valid @RequestBody NovaMensagem d, Authentication quem) {
        return MensagemDto.de(repo.save(nova(d.texto(), d.para(), d.grupo(), quem)));
    }

    /** Mensagem com anexo: foto (JPG, PNG, WEBP) ou PDF de até 5 MB; o texto é opcional. */
    @PostMapping(value = "/api/chat-equipe/anexo", consumes = org.springframework.http.MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    @org.springframework.transaction.annotation.Transactional
    public MensagemDto anexar(@org.springframework.web.bind.annotation.RequestPart("arquivo") org.springframework.web.multipart.MultipartFile arquivo,
                              @RequestParam(required = false) String texto, @RequestParam(required = false) String para,
                              @RequestParam(required = false) Long grupo, Authentication quem) throws java.io.IOException {
        byte[] b = arquivo.getBytes();
        if (b.length == 0) throw new br.com.marcoslab.lojasandrade.erro.Erros.Validacao(java.util.Map.of("arquivo", "Escolha um arquivo."));
        if (b.length > MAX_ANEXO) throw new br.com.marcoslab.lojasandrade.erro.Erros.Validacao(java.util.Map.of("arquivo", "O arquivo passa de 5 MB."));
        // o tipo vem do conteúdo, não do nome nem do que o navegador diz
        String tipo = br.com.marcoslab.lojasandrade.ordem.OrdemCicloService.tipoDaImagem(b);
        if (tipo == null && b.length > 4 && b[0] == '%' && b[1] == 'P' && b[2] == 'D' && b[3] == 'F') tipo = "application/pdf";
        if (tipo == null) throw new br.com.marcoslab.lojasandrade.erro.Erros.Validacao(java.util.Map.of("arquivo", "Envie uma foto (JPG, PNG, WEBP) ou um PDF."));
        String nome = arquivo.getOriginalFilename() == null ? "arquivo" : arquivo.getOriginalFilename().replaceAll("[\\\\/\\r\\n\"]", "_");
        if (nome.length() > 120) nome = nome.substring(nome.length() - 120);
        String t = texto == null || texto.isBlank() ? "" : texto.strip();
        if (t.length() > 2000) throw new br.com.marcoslab.lojasandrade.erro.Erros.Validacao(java.util.Map.of("texto", "Mensagem longa demais."));
        MensagemEquipe m = nova(t, para, grupo, quem);
        m.anexoNome = nome;
        m.anexoTipo = tipo;
        m = repo.save(m);
        AnexoEquipe a = new AnexoEquipe();
        a.mensagemId = m.id;
        a.conteudo = b;
        anexos.save(a);
        return MensagemDto.de(m);
    }

    /** O arquivo anexado, só para quem pode ver a mensagem. */
    @GetMapping("/api/chat-equipe/anexo/{mensagemId}")
    public org.springframework.http.ResponseEntity<byte[]> anexo(@org.springframework.web.bind.annotation.PathVariable Long mensagemId, Authentication quem) {
        MensagemEquipe m = repo.findById(mensagemId).filter(x -> x.anexoTipo != null && podeVer(x, quem))
                .orElseThrow(() -> new br.com.marcoslab.lojasandrade.erro.Erros.NaoEncontrado("Anexo não encontrado."));
        byte[] b = anexos.findById(mensagemId).map(a -> a.conteudo).orElseThrow(() -> new br.com.marcoslab.lojasandrade.erro.Erros.NaoEncontrado("Anexo não encontrado."));
        return org.springframework.http.ResponseEntity.ok().contentType(org.springframework.http.MediaType.parseMediaType(m.anexoTipo))
                .header("Content-Disposition", org.springframework.http.ContentDisposition.inline().filename(m.anexoNome, java.nio.charset.StandardCharsets.UTF_8).build().toString())
                .header("X-Content-Type-Options", "nosniff")
                .body(b);
    }

    private boolean podeVer(MensagemEquipe m, Authentication quem) {
        if (m.grupoId != null) return grupos.findById(m.grupoId).map(g -> g.membros.contains(quem.getName())).orElse(false);
        if (m.destinatarioLogin != null) return quem.getName().equals(m.autorLogin) || quem.getName().equals(m.destinatarioLogin);
        return true;
    }

    private MensagemEquipe nova(String texto, String paraBruto, Long grupo, Authentication quem) {
        MensagemEquipe m = new MensagemEquipe();
        m.autorLogin = quem.getName();
        m.autorNome = perfis.findById(quem.getName()).map(Perfil::getNome)
                .orElseGet(() -> usuarios.findByLogin(quem.getName()).map(Usuario::getNome).orElse("Dono da loja"));
        m.texto = texto.strip();
        if (grupo != null) {
            grupoDoMembro(grupo, quem);
            m.grupoId = grupo;
        } else if (paraBruto != null && !paraBruto.isBlank()) {
            String para = paraBruto.strip();
            boolean existe = para.equals(loginDoDono) || usuarios.findByLogin(para).map(Usuario::isAtivo).orElse(false);
            if (!existe || para.equals(quem.getName())) throw new br.com.marcoslab.lojasandrade.erro.Erros.NaoEncontrado("Pessoa não encontrada na equipe.");
            m.destinatarioLogin = para;
        }
        m.criadaEm = LocalDateTime.now(clock);
        return m;
    }
}
