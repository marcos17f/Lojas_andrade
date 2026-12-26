package br.com.marcoslab.lojasandrade.agente;

import br.com.marcoslab.lojasandrade.agente.Llm.Extracao;
import br.com.marcoslab.lojasandrade.erro.Erros;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.math.BigDecimal;
import java.text.Normalizer;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * O roteiro de assistência: uma máquina de estados. O modelo de IA nunca decide a ordem nem inventa dado: horário vem das vagas,
 * preço da tabela, endereço do cadastro. Esta classe não depende do Spring: recebe as ferramentas e devolve uma decisão.
 */
public final class Roteiro {

    public enum Passo { ABORDAGEM, UNIDADE, TRIAGEM, NECESSIDADE, RESERVA_NOME, HORARIOS, REMARCAR, HUMANO, FIM_NAO }

    private static final Set<String> NAO_EH_NOME = Set.of("loja", "lojas", "cell", "cel", "celular", "celulares", "assistencia", "tecnica", "store",
            "shop", "atendimento", "comercial", "vendas", "suporte", "oficial", "empresa", "contato", "cliente", "whatsapp", "user", "usuario");

    /** Primeiro nome do perfil do WhatsApp ("Renê Filho" → "Renê"); null se não parece nome de pessoa (vazio, emoji, número, marca, "UseDonaAnna"). */
    public static String primeiroNome(String perfil) {
        if (perfil == null || perfil.isBlank()) return null;
        String p = perfil.strip().split("\\s+")[0];
        if (!p.matches("\\p{L}{2,15}") || NAO_EH_NOME.contains(norm(p))) return null;
        // letra maiúscula no meio é nome de marca ou apelido colado ("UseDonaAnna", "JoaoCell")
        if (!p.substring(1).equals(p.substring(1).toLowerCase())) return null;
        return Character.toUpperCase(p.charAt(0)) + p.substring(1);
    }

    private static final Set<String> MINUSCULAS_NO_NOME = Set.of("da", "de", "do", "das", "dos", "e");

    /** "ana karine" → "Ana Karine"; "maria das dores" → "Maria das Dores". */
    public static String nomeBonito(String nome) {
        if (nome == null || nome.isBlank()) return nome;
        StringBuilder b = new StringBuilder();
        for (String p : nome.strip().toLowerCase(PT).split("\\s+")) {
            if (b.length() > 0) b.append(' ');
            b.append(b.length() > 0 && MINUSCULAS_NO_NOME.contains(p) ? p : Character.toUpperCase(p.charAt(0)) + p.substring(1));
        }
        return b.toString();
    }

    /** O passo que a IA recebe: depois do "com quem eu falo?", ela deve ler a resposta como nome. */
    public static String passoParaIa(Estado e) {
        return e.pediuNome ? Passo.RESERVA_NOME.name() : e.passo.name();
    }

    /** Sem conversa por esse tempo, o próximo contato do cliente começa um atendimento novo. */
    public static final java.time.Duration RECOMECA_DEPOIS = java.time.Duration.ofHours(12);

    /** A última resposta da agente nessa conversa foi há {@link #RECOMECA_DEPOIS} ou mais. */
    public static boolean deveRecomecar(LocalDateTime ultimaResposta, LocalDateTime agora) {
        return !ultimaResposta.plus(RECOMECA_DEPOIS).isAfter(agora);
    }

    /** Atendimento novo: guarda só quem é o cliente, a loja e o agendamento que ele já tem (para remarcar ou cancelar). */
    public static Estado recomecar(Estado antigo) {
        Estado e = new Estado();
        e.nome = antigo.nome;
        e.unidadeId = antigo.unidadeId;
        e.agendamentoId = antigo.agendamentoId;
        e.agendadoPara = antigo.agendadoPara;
        e.apresentou = antigo.nome != null;
        return e;
    }

    /** O que já se sabe da conversa; vai e volta do banco como JSON em {@code conversa.estado_ia}. */
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class Estado {
        public Passo passo = Passo.ABORDAGEM;
        public String aparelho;
        public String modelo;
        public String defeito;
        public String nome;
        public Long unidadeId;
        public Boolean aceitou;
        public List<String> horarios = new ArrayList<>();
        public Long agendamentoId;
        /** Horário do agendamento atual (ISO), para remarcar e antecipar. */
        public String agendadoPara;
        public int tentativas;
        public int erros;
        /** Mensagens seguidas em que a IA não entendeu nada; na segunda, a equipe é avisada. */
        public int semEntender;
        /** Id da primeira mensagem deste atendimento: o histórico que a IA recebe começa aqui (não mistura o atendimento de antes). */
        public long inicioId;
        public boolean saudou;
        public boolean avisouForaHorario;
        public boolean falouAvaliacao;
        /** Perguntou "com quem eu falo?" no primeiro "oi": a próxima mensagem deve trazer o nome. */
        public boolean pediuNome;
        /** O que o cliente perguntou antes de dizer o nome ("PECA" ou "PRECO"): respondido assim que o nome chega. */
        public String pendente;
        /** Já pediu o nome de novo (depois de um "tudo bem e você?"): não pergunta uma terceira vez. */
        public boolean repetiuNome;
        /** Já disse "Prazer, Fulano": não repete na hora dos horários. */
        public boolean apresentou;
        /** Produtos que a IA acabou de mostrar: o próximo "sim" do cliente é para separar. */
        public List<String> produtosOferecidos = new ArrayList<>();
        /** Preço de cada produto oferecido, na mesma ordem (para "o mais barato"). */
        public List<BigDecimal> precosOferecidos = new ArrayList<>();
        /** Quando o freio contra loop parou a IA nesta conversa (ISO); null = respondendo normalmente. */
        public String freioEm;
    }

    public record UnidadeInfo(Long id, String nome, String endereco, String referencia, String estacionamento, String mapaUrl) {
    }

    public record MidiaInfo(String url, String legenda) {
    }

    public record OrcamentoInfo(String servico, BigDecimal minimo, BigDecimal maximo, String observacao) {
    }

    /** quantidade nula = loja não controla o estoque desse produto: a agente oferece sem afirmar que tem. */
    public record ProdutoInfo(String nome, BigDecimal preco, Integer quantidade) {
    }

    public record AgendadoInfo(Long agendamentoId, String numeroOs) {
    }

    public record GarantiaInfo(String descricao, LocalDate fim) {
    }

    /** O que a agente pode consultar e fazer. A implementação real usa os serviços da loja. */
    public interface Ferramentas {
        List<UnidadeInfo> unidades();

        List<LocalDateTime> vagas(Long unidadeId, int quantidade);

        boolean temVaga(Long unidadeId, LocalDateTime inicio);

        AgendadoInfo agendar(Long unidadeId, String nome, String whatsapp, String marca, String modelo, String defeito, LocalDateTime inicio);

        void cancelar(Long agendamentoId);

        void remarcar(Long agendamentoId, LocalDateTime novoInicio);

        List<GarantiaInfo> garantias(String whatsapp);

        Optional<OrcamentoInfo> orcar(String servico, String modelo, Long unidadeId);

        Optional<String> conhecimento(String defeito);

        List<MidiaInfo> provaSocial(Long unidadeId);

        List<MidiaInfo> fachada(Long unidadeId);

        List<MidiaInfo> mapa(Long unidadeId);

        boolean abertoAgora();

        /** Horário de funcionamento para o cliente ler (ex.: "segunda a sexta, das 8h às 18h"); null sem horário cadastrado. */
        default String funcionamento() {
            return null;
        }

        List<ProdutoInfo> produtos(String consulta);

        LocalDateTime agora();
    }

    public record Config(String nomeAgente, boolean avisaAssistenteVirtual, boolean orcamentoDireto) {
    }

    /** Um balão de texto ou uma imagem. {@code reescrever}: o modelo pode mudar o tom (texto sem dados críticos). */
    public record Saida(String texto, String imagemUrl, String legenda, boolean reescrever) {
        static Saida texto(String t, boolean reescrever) {
            return new Saida(t, null, null, reescrever);
        }

        static Saida imagem(String url, String legenda) {
            return new Saida(null, url, legenda, false);
        }

        public boolean ehImagem() {
            return imagemUrl != null;
        }
    }

    /** Efeitos no CRM: MOVER_SE_NOVO, MOVER, TAG, CAMPO, RESUMO, TEMPERATURA. */
    public record Acao(String tipo, String a, String b) {
    }

    /** {@code handoff}: motivo para passar à equipe (a IA pausa). {@code aguardandoHumano}: fim do roteiro, a equipe assume. */
    public record Decisao(List<Saida> saidas, List<Acao> acoes, String handoff, boolean aguardandoHumano) {
    }

    private static final DateTimeFormatter DIA = DateTimeFormatter.ofPattern("dd/MM");
    private static final DateTimeFormatter HORA = DateTimeFormatter.ofPattern("HH:mm");
    private static final Locale PT = Locale.of("pt", "BR");
    private static final int MAX_TENTATIVAS = 3;

    private Roteiro() {
    }

    // ---------- textos de apoio ----------

    static String norm(String s) {
        return Normalizer.normalize(s == null ? "" : s.toLowerCase(), Normalizer.Form.NFD).replaceAll("\\p{M}", "");
    }

    /** Serviço da tabela de preços que corresponde ao defeito, ou null se não houver correspondência clara. */
    public static String servicoDoDefeito(String defeito) {
        String d = norm(defeito);
        if (d.contains("tela") || d.contains("display")) return "Troca de tela";
        if (d.contains("bateria")) return "Troca de bateria";
        if (d.contains("carrega") || d.contains("conector")) return "Conector de carga";
        return null;
    }

    static String quando(LocalDateTime dt, LocalDateTime agora) {
        LocalDate hoje = agora.toLocalDate();
        String dia = dt.toLocalDate().equals(hoje) ? "hoje" : dt.toLocalDate().equals(hoje.plusDays(1)) ? "amanhã"
                : dt.getDayOfWeek().getDisplayName(TextStyle.FULL, PT);
        return dia + " (" + DIA.format(dt) + ") às " + HORA.format(dt);
    }

    private static String descricaoDoAparelho(Estado e) {
        String base = e.aparelho == null ? "aparelho" : e.aparelho;
        return e.modelo == null ? base : base + " " + e.modelo;
    }

    private static String perguntaTriagem(String defeito) {
        String d = norm(defeito);
        if (d.contains("liquido") || d.contains("molh") || d.contains("agua")) return "Ele chegou a ligar depois que molhou? Ainda dá imagem na tela?";
        if (d.contains("tela") || d.contains("display")) return "A tela funciona normalmente ou tem alguma linha, mancha ou parte escura? E o toque responde?";
        if (d.contains("liga")) return "Ele chega a dar algum sinal (vibra, acende a tela) ou fica totalmente apagado?";
        if (d.contains("carrega") || d.contains("conector")) return "Ele carrega se você mexer no cabo, ou não carrega de jeito nenhum? Já testou com outro carregador?";
        if (d.contains("bateria")) return "Ele desliga sozinho ou só dura pouco? Esquenta mais que o normal?";
        return "Ele chega a ligar normalmente? Aconteceu alguma queda ou contato com água?";
    }

    /** Endereço e ponto de referência do cadastro; com mais de uma loja, todas. */
    private static String respostaEndereco(List<UnidadeInfo> us) {
        if (us.isEmpty()) return "O endereço a nossa equipe te passa certinho 😊";
        if (us.size() == 1) {
            UnidadeInfo u = us.get(0);
            return "Ficamos em: " + u.endereco() + (u.referencia() == null || u.referencia().isBlank() ? "" : " (" + u.referencia() + ")") + " 📍";
        }
        StringBuilder b = new StringBuilder("Nossas lojas:");
        for (UnidadeInfo u : us) b.append("\n• ").append(u.nome()).append(" — ").append(u.endereco())
                .append(u.referencia() == null || u.referencia().isBlank() ? "" : " (" + u.referencia() + ")");
        return b.toString();
    }

    private static String respostaFuncionamento(Ferramentas f, List<UnidadeInfo> us) {
        String horario = f.funcionamento();
        StringBuilder b = new StringBuilder(horario == null ? "Nosso horário a equipe confirma pra você 😊" : "Funcionamos " + horario + " 😊");
        if (us.size() == 1) b.append("\nFicamos em: ").append(us.get(0).endereco());
        else if (us.size() > 1) {
            b.append("\nNossas lojas:");
            for (UnidadeInfo u : us) b.append("\n• ").append(u.nome()).append(" — ").append(u.endereco());
        }
        return b.toString();
    }

    private static String perguntaUnidade(List<UnidadeInfo> us) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < us.size(); i++) b.append(i + 1).append(") ").append(us.get(i).nome()).append(" — ").append(us.get(i).endereco()).append('\n');
        return "Temos " + us.size() + " lojas:\n" + b.toString().stripTrailing() + "\nQual fica mais perto de você?";
    }

    private static UnidadeInfo unidade(Estado e, List<UnidadeInfo> us) {
        return us.stream().filter(u -> u.id().equals(e.unidadeId)).findFirst().orElse(us.isEmpty() ? null : us.get(0));
    }

    /** Quem a mensagem do cliente escolheu: por número ("2", "a primeira") ou por palavras do nome/endereço. */
    static Long resolverUnidade(String texto, List<UnidadeInfo> us) {
        if (us.size() == 1) return us.get(0).id();
        String t = norm(texto);
        Matcher n = Pattern.compile("(?:^|\\W)(?:loja\\s*)?([1-9])(?:\\W|$)").matcher(t);
        if (n.find()) {
            int i = Integer.parseInt(n.group(1)) - 1;
            if (i < us.size()) return us.get(i).id();
        }
        String[] ordinais = {"primeira", "segunda", "terceira", "quarta"};
        for (int i = 0; i < ordinais.length && i < us.size(); i++) if (t.contains(ordinais[i])) return us.get(i).id();
        Long melhor = null;
        int melhorPontos = 0;
        boolean empate = false;
        for (UnidadeInfo u : us) {
            int pontos = 0;
            for (String palavra : norm(u.nome() + " " + u.endereco() + " " + (u.referencia() == null ? "" : u.referencia())).split("\\W+")) {
                if (palavra.length() >= 4 && !List.of("loja", "rua", "avenida", "praca").contains(palavra) && t.contains(palavra)) pontos++;
            }
            if (pontos > melhorPontos) {
                melhorPontos = pontos;
                melhor = u.id();
                empate = false;
            } else if (pontos == melhorPontos && pontos > 0) {
                empate = true;
            }
        }
        return empate ? null : melhor;
    }

    /** Bom dia (5h às 11h59), boa tarde (12h às 17h59) ou boa noite, pela hora da loja. */
    static String cumprimento(LocalDateTime agora) {
        int h = agora.getHour();
        return h >= 5 && h < 12 ? "Bom dia!" : h >= 12 && h < 18 ? "Boa tarde!" : "Boa noite!";
    }

    private static List<Saida> saudacao(Config cfg, Estado e, Ferramentas f) {
        if (e.saudou) return List.of();
        e.saudou = true;
        String nome = cfg.nomeAgente();
        String quem = norm(nome).contains("lojas andrade") ? "sou a " + Character.toLowerCase(nome.charAt(0)) + nome.substring(1) : "aqui é a " + nome + ", da Lojas Andrade";
        String oi = e.nome != null
                ? "Oie, " + e.nome + "! " + cumprimento(f.agora()).replace("!", ",") + " " + quem + " 😊"
                : cumprimento(f.agora()) + " Oie, " + quem + " 😊";
        if (cfg.avisaAssistenteVirtual() && !norm(nome).contains("assistente")) oi += " Sou a assistente virtual da loja.";
        return List.of(Saida.texto(oi, false));
    }

    private static Decisao entregar(List<Saida> saidas, List<Acao> acoes) {
        return new Decisao(saidas, acoes, null, false);
    }

    private static Decisao passarParaEquipe(Estado e, String motivo, String mensagem, List<Saida> antes) {
        List<Saida> s = new ArrayList<>(antes);
        s.add(Saida.texto(mensagem, true));
        return new Decisao(s, List.of(), motivo, false);
    }

    // ---------- o roteiro ----------

    public static Decisao decidir(Estado e, Extracao x, String whatsapp, Config cfg, Ferramentas f) {
        List<Saida> out = new ArrayList<>();
        List<Acao> acoes = new ArrayList<>();
        List<UnidadeInfo> unidades = f.unidades();

        // passagens imediatas para a equipe: a agente não mexe em desconto, pagamento, reclamação, aparelho já na loja
        switch (x.intencao()) {
            case IRRITADO -> { return passarParaEquipe(e, "cliente irritado", "Sinto muito pelo transtorno! Vou chamar agora uma pessoa da nossa equipe para resolver isso com você.", out); }
            case JURIDICO -> { return passarParaEquipe(e, "assunto jurídico ou reclamação formal", "Entendo. Vou chamar agora uma pessoa da nossa equipe para falar com você sobre isso.", out); }
            case DESCONTO -> { return passarParaEquipe(e, "pedido de desconto", "Sobre valores e condições, quem pode te ajudar é a nossa equipe. Já estou chamando alguém para falar com você!", out); }
            case PAGAMENTO -> { return passarParaEquipe(e, "assunto de pagamento", "Sobre pagamento, a nossa equipe te explica direitinho. Já estou chamando alguém para falar com você!", out); }
            case STATUS_APARELHO -> { return passarParaEquipe(e, "pergunta sobre aparelho que já está na loja", "Vou pedir para a equipe conferir o seu aparelho e já te respondem!", out); }
            case GARANTIA -> { return garantia(e, whatsapp, f, out); }
            case CONFIRMAR -> { if (e.agendamentoId != null) return confirmarPresenca(); }
            case CANCELAR -> { return cancelarHorario(e, f, out); }
            case AGRADECIMENTO -> { return despedida(e, f); }
            case REMARCAR -> { return remarcarHorario(e, x, f, unidades, out); }
            default -> { }
        }

        // duas mensagens seguidas sem entender nada: a equipe é avisada (o primeiro "oi" e o "obrigado" depois de agendar não contam)
        if (!naoEntendeu(x) || e.pediuNome) e.semEntender = 0;
        else if (e.saudou && e.passo != Passo.HUMANO && e.passo != Passo.FIM_NAO && ++e.semEntender >= 2) {
            e.semEntender = 0;
            return passarParaEquipe(e, "duas mensagens seguidas sem entender",
                    "Não consegui entender direitinho 😅 Vou chamar alguém da nossa equipe para te ajudar, só um instante!", out);
        }

        // resposta à oferta de separar o produto: a IA fecha sozinha e só avisa a equipe internamente
        // "pode separar o mais barato": a IA pode ler um produto na frase, mas é a resposta à oferta
        if (!e.produtosOferecidos.isEmpty() && (x.intencao() != Llm.Intencao.PRODUTO || Boolean.TRUE.equals(x.aceitou()))) {
            List<String> oferecidos = e.produtosOferecidos;
            String escolhido = !Boolean.TRUE.equals(x.aceitou()) ? null
                    : norm(x.produto()).contains("barat") ? maisBarato(oferecidos, e.precosOferecidos) : qualOferecido(x.produto(), oferecidos);
            e.produtosOferecidos = new ArrayList<>();
            e.precosOferecidos = new ArrayList<>();
            if (Boolean.TRUE.equals(x.aceitou())) {
                out.add(Saida.texto("Combinado! Já deixei separado " + (escolhido == null ? "" : "o " + escolhido + " ") + "pra você retirar na loja 😊 "
                        + (unidades.size() == 1 ? "Fica em: " + unidades.get(0).endereco() + ". " : "") + "Posso te ajudar com mais alguma coisa?", false));
                return new Decisao(out, List.of(new Acao("MOVER_SE_NOVO", "Em atendimento (IA)", null)),
                        "separar para retirada: " + (escolhido != null ? escolhido : String.join(", ", oferecidos)), false);
            }
            if (Boolean.FALSE.equals(x.aceitou())) {
                out.add(Saida.texto("Tudo bem! Se precisar de mais alguma coisa, é só me chamar 😊", true));
                return entregar(out, List.of());
            }
        }

        // "quais telas vocês têm? original ou similar?": é peça de conserto, não produto do catálogo (senão "tela" achava smartwatch)
        boolean pecaDeConserto = (x.intencao() == Llm.Intencao.PRODUTO || x.intencao() == Llm.Intencao.PRECO) && ehPecaDeConserto(x.produto());

        // varejo: produto com estoque ou sem estoque controlado ("a confirmar"); estoque zerado não é oferecido
        if (x.intencao() == Llm.Intencao.PRODUTO && !pecaDeConserto) {
            List<ProdutoInfo> achados = f.produtos(x.produto() == null ? "" : x.produto()).stream().filter(p -> p.quantidade() == null || p.quantidade() > 0).limit(3).toList();
            out.addAll(saudacao(cfg, e, f));
            if (achados.isEmpty()) {
                out.add(Saida.texto("Esse eu não tenho confirmado no estoque agora 😕 Quer que eu veja outro modelo ou outra opção pra você?", true));
                return new Decisao(out, List.of(new Acao("MOVER_SE_NOVO", "Em atendimento (IA)", null)), null, false);
            }
            boolean aConfirmar = achados.stream().anyMatch(p -> p.quantidade() == null);
            StringBuilder b = new StringBuilder(aConfirmar ? "Temos no nosso catálogo 😊\n" : "Temos sim! 😊\n");
            // preço zerado = ainda não cadastrado: a IA não inventa valor, a equipe confirma
            boolean semPreco = false;
            for (ProdutoInfo p : achados) {
                b.append("• ").append(p.nome());
                if (p.preco() != null && p.preco().signum() > 0) b.append(" — R$ ").append(String.format(PT, "%.2f", p.preco()));
                else semPreco = true;
                b.append('\n');
            }
            if (semPreco) b.append("O valor a nossa equipe te confirma 😊\n");
            if (aConfirmar) b.append("A disponibilidade do modelo certinho a loja confirma pra você na hora 😊");
            out.add(Saida.texto(b.toString().stripTrailing(), false));
            e.produtosOferecidos = achados.stream().map(ProdutoInfo::nome).toList();
            e.precosOferecidos = achados.stream().map(ProdutoInfo::preco).toList();
            return new Decisao(withLast(out, "Quer que eu separe algum pra você retirar na loja? 😊"),
                    List.of(new Acao("MOVER_SE_NOVO", "Em atendimento (IA)", null)), null, false);
        }

        // depois de chamar a equipe sem agendar, um novo defeito recomeça o atendimento
        if (e.passo == Passo.HUMANO && e.agendamentoId == null && x.defeito() != null) e.passo = Passo.ABORDAGEM;

        // guarda o que o cliente informou
        if (x.aparelho() != null) e.aparelho = x.aparelho();
        if (x.modelo() != null) e.modelo = x.modelo();
        if (x.defeito() != null) e.defeito = x.defeito();
        if (x.nome() != null) e.nome = nomeBonito(x.nome());
        boolean trocouDeUnidade = false;
        if (x.unidade() != null) {
            Long escolhida = resolverUnidade(x.unidade(), unidades);
            if (escolhida != null && !escolhida.equals(e.unidadeId)) {
                trocouDeUnidade = e.unidadeId != null;
                e.unidadeId = escolhida;
            }
        }
        if (e.unidadeId == null && unidades.size() == 1) e.unidadeId = unidades.get(0).id();

        boolean primeiroContato = !e.saudou;
        out.addAll(saudacao(cfg, e, f));
        if (!e.avisouForaHorario && !f.abertoAgora()) {
            e.avisouForaHorario = true;
            out.add(Saida.texto("Agora estamos fora do horário de atendimento, mas já deixo tudo organizado para você 😊", false));
        }

        // chegou contando o problema e não sabemos o nome: pergunta antes de seguir (o que ele contou fica guardado)
        if (primeiroContato && e.nome == null && !soCumprimento(x)
                && (x.intencao() == Llm.Intencao.ATENDIMENTO || x.intencao() == Llm.Intencao.PRECO)) {
            e.pediuNome = true;
            e.pendente = pecaDeConserto ? "PECA" : x.intencao() == Llm.Intencao.PRECO ? "PRECO" : null;
            out.add(Saida.texto("Antes de tudo, com quem eu falo? 😊", false));
            return entregar(out, acoes);
        }

        if (e.pediuNome && x.nome() == null && soCumprimento(x) && !e.repetiuNome) {
            // "tudo bem sim, e você?": responde e continua esperando o nome
            e.repetiuNome = true;
            out.add(Saida.texto("Tudo ótimo por aqui também, obrigada! 😊 E qual é o seu nome?", false));
            return entregar(out, acoes);
        }
        if (e.pediuNome) {
            e.pediuNome = false;
            if (x.nome() != null) {
                e.apresentou = true;
                out.add(Saida.texto("Prazer, " + e.nome + "! 😊", false));
                if ("PECA".equals(e.pendente)) responderPeca(e, out);
                else if ("PRECO".equals(e.pendente)) responderPreco(e, cfg, f, out, acoes);
                e.pendente = null;
                // só o nome: pergunta em aberto; se ele já tinha contado o problema, segue dali; nome junto com o pedido: segue o atendimento
                if (soCumprimento(x) && e.defeito == null && e.aparelho == null) {
                    out.add(Saida.texto("Em que podemos te ajudar?", false));
                    return entregar(out, acoes);
                }
            }
        }

        boolean endereco = x.intencao() == Llm.Intencao.ENDERECO;
        if ((x.intencao() == Llm.Intencao.HORARIO || endereco) && e.passo != Passo.HORARIOS && e.passo != Passo.REMARCAR) {
            out.add(Saida.texto(endereco ? respostaEndereco(unidades) : respostaFuncionamento(f, unidades), false));
            // na abordagem segue o fluxo (o cliente pode ter contado o defeito junto); nos outros passos, repete a pergunta pendente
            if (e.passo != Passo.ABORDAGEM || e.defeito == null) {
                if (e.passo == Passo.HUMANO) out.add(Saida.texto("Posso te ajudar com mais alguma coisa? 😊", true));
                else if (e.passo == Passo.ABORDAGEM) out.add(Saida.texto("Em que mais podemos te ajudar? 😊", false));
                else out.add(Saida.texto(perguntaDoPasso(e, unidades), true));
                return entregar(out, acoes);
            }
        }

        if (trocouDeUnidade) {
            UnidadeInfo u = unidade(e, unidades);
            if (u != null) out.add(Saida.texto("Combinado! Vamos de " + u.nome() + " então 😊", true));
            if (e.passo == Passo.HORARIOS) return oferecerHorarios(e, f, unidades, out, acoes);
        }

        if (x.intencao() == Llm.Intencao.FORA_ESCOPO) {
            out.add(Saida.texto("Eu cuido só de assuntos da Lojas Andrade, como assistência técnica e produtos 😊", true));
            out.add(Saida.texto(perguntaDoPasso(e, unidades), true));
            return entregar(out, acoes);
        }

        if (pecaDeConserto) responderPeca(e, out);
        else if (x.intencao() == Llm.Intencao.PRECO) responderPreco(e, cfg, f, out, acoes);

        if (e.aparelho != null && e.defeito != null && e.passo == Passo.ABORDAGEM) acoes.add(new Acao("TEMPERATURA", "Lead Morno", null));
        acoes.add(new Acao("MOVER_SE_NOVO", "Em atendimento (IA)", null));

        switch (e.passo) {
            case ABORDAGEM -> abordagem(e, f, unidades, out, soCumprimento(x));
            case UNIDADE -> {
                if (e.unidadeId == null && !unidades.isEmpty()) pedirDeNovo(e, "Não consegui identificar qual loja 😅 " + perguntaUnidade(unidades), out);
                else triagem(e, f, out);
            }
            case TRIAGEM -> urgenciaENecessidade(e, f, out);
            case NECESSIDADE -> {
                Decisao d = necessidade(e, x, f, unidades, out, acoes);
                if (d != null) return d;
            }
            case RESERVA_NOME -> {
                if (e.nome == null) pedirDeNovo(e, "Pra eu deixar a ordem de serviço aberta, qual é o seu nome?", out);
                else return oferecerHorarios(e, f, unidades, out, acoes);
            }
            case HORARIOS -> {
                return escolherHorario(e, x, whatsapp, f, unidades, out, acoes);
            }
            case REMARCAR -> {
                return escolherNovoHorario(e, x, f, unidades, out);
            }
            case FIM_NAO -> {
                e.passo = Passo.NECESSIDADE;
                e.aceitou = null;
                e.tentativas = 0;
                out.add(Saida.texto("Que bom te ver de volta! 😊", true));
                out.add(Saida.texto("Se você pudesse ter um diagnóstico gratuito feito por um técnico experiente e já sair sabendo o que precisa ser feito, faria sentido pra você?", true));
            }
            // a IA nunca fica muda: depois do agendamento ou de chamar a equipe, ainda responde
            case HUMANO -> out.add(Saida.texto(e.agendadoPara != null
                    ? "Seu horário está marcado: " + quando(LocalDateTime.parse(e.agendadoPara), f.agora()) + " 😊 Posso te ajudar com mais alguma coisa?"
                    : "Posso te ajudar com mais alguma coisa? 😊", true));
            default -> { }
        }

        if (e.tentativas > MAX_TENTATIVAS) {
            return passarParaEquipe(e, "a agente não conseguiu avançar na conversa", "Vou chamar alguém da equipe para te ajudar melhor, só um instante!", List.of());
        }
        return entregar(out, acoes);
    }

    private static Decisao despedida(Estado e, Ferramentas f) {
        e.semEntender = 0;
        e.produtosOferecidos = new ArrayList<>();
        e.passo = Passo.HUMANO;
        String texto = e.agendadoPara != null ? "Por nada! Seu horário está marcado: " + quando(LocalDateTime.parse(e.agendadoPara), f.agora()) + " 😊"
                : "Por nada! Qualquer coisa é só me chamar por aqui 😊";
        return entregar(List.of(Saida.texto(texto, false)), List.of());
    }

    private static List<Saida> withLast(List<Saida> s, String texto) {
        List<Saida> r = new ArrayList<>(s);
        r.add(Saida.texto(texto, true));
        return r;
    }

    private static void pedirDeNovo(Estado e, String texto, List<Saida> out) {
        e.tentativas++;
        out.add(Saida.texto(texto, true));
    }

    /** A pergunta que a agente está esperando o cliente responder neste passo. */
    public static String perguntaDoPasso(Estado e, List<UnidadeInfo> us) {
        return switch (e.passo) {
            case ABORDAGEM -> "Qual é o aparelho (celular, tablet, notebook ou videogame) e o que está acontecendo com ele?";
            case UNIDADE -> perguntaUnidade(us);
            case TRIAGEM -> perguntaTriagem(e.defeito);
            case NECESSIDADE, FIM_NAO -> "Se você pudesse ter um diagnóstico gratuito feito por um técnico experiente, faria sentido pra você?";
            case RESERVA_NOME -> "Qual é o seu nome para eu deixar a ordem de serviço aberta?";
            case HORARIOS, REMARCAR -> "Qual dos horários fica melhor pra você?";
            case HUMANO -> "";
        };
    }

    private static void responderPeca(Estado e, List<Saida> out) {
        out.add(Saida.texto("Trabalhamos com peça original e com compatível 😊 Qual serve no seu aparelho e o valor, o técnico confirma na avaliação, que é gratuita.", false));
        e.falouAvaliacao = true;
    }

    private static void responderPreco(Estado e, Config cfg, Ferramentas f, List<Saida> out, List<Acao> acoes) {
        String servico = e.defeito == null ? null : servicoDoDefeito(e.defeito);
        if (cfg.orcamentoDireto() && servico != null && e.modelo != null) {
            Optional<OrcamentoInfo> o = f.orcar(servico, e.modelo, e.unidadeId);
            if (o.isPresent()) {
                OrcamentoInfo p = o.get();
                String valor = p.minimo().compareTo(p.maximo()) == 0 ? "R$ " + String.format(PT, "%.2f", p.minimo())
                        : "de R$ " + String.format(PT, "%.2f", p.minimo()) + " a R$ " + String.format(PT, "%.2f", p.maximo());
                out.add(Saida.texto("Pela nossa tabela, " + servico.toLowerCase(PT) + " do " + e.modelo + " fica " + valor
                        + (p.observacao() == null ? " (valor confirmado na bancada)" : " (" + p.observacao() + ")") + ".", false));
                acoes.add(new Acao("MOVER", "Orçamento enviado", null));
                return;
            }
            if (!e.falouAvaliacao) out.add(Saida.texto("Esse valor o técnico confirma na avaliação, que é gratuita 😊", true));
            e.falouAvaliacao = true;
            return;
        }
        if (!e.falouAvaliacao) out.add(Saida.texto("Pra te passar o valor certinho, o técnico precisa avaliar o aparelho — e essa avaliação é gratuita 😊", true));
        e.falouAvaliacao = true;
    }

    /** O produto oferecido que o cliente nomeou ("a semi case"); null se não nomeou nenhum ou se o nome serve para mais de um. */
    static String qualOferecido(String pedido, List<String> oferecidos) {
        String p = norm(pedido).replace("capinha", "").replace("pelicula", "").replace("fone", "").trim();
        if (p.length() < 3) return null;
        List<String> casam = oferecidos.stream().filter(o -> norm(o).contains(p) || p.contains(norm(o))).toList();
        return casam.size() == 1 ? casam.get(0) : null;
    }

    private static final Pattern PECA = Pattern.compile("\\b(tela|telas|display|frontal|bateria|conector|camera|vidro|tampa|placa|alto falante|auricular)\\b");
    private static final Pattern ACESSORIO = Pattern.compile("pelicula|capinha|capa\\b|carregador|fonte|fone|cabo|caixa|caixinha|smartwatch|relogio|suporte|power ?bank|cartao");

    /** Peça de reposição para conserto (tela, bateria, conector...), não acessório pronto ("película de tela" é acessório). */
    static boolean ehPecaDeConserto(String produto) {
        String p = norm(produto);
        return PECA.matcher(p).find() && !ACESSORIO.matcher(p).find();
    }

    /** O produto de menor preço cadastrado entre os oferecidos; null se nenhum tem preço. */
    static String maisBarato(List<String> nomes, List<BigDecimal> precos) {
        String melhor = null;
        BigDecimal menor = null;
        for (int i = 0; i < nomes.size() && i < precos.size(); i++) {
            BigDecimal p = precos.get(i);
            if (p != null && p.signum() > 0 && (menor == null || p.compareTo(menor) < 0)) {
                menor = p;
                melhor = nomes.get(i);
            }
        }
        return melhor;
    }

    /** A IA não tirou nada da mensagem: nenhuma intenção específica e nenhum campo. */
    static boolean naoEntendeu(Extracao x) {
        return soCumprimento(x) && x.unidade() == null && x.nome() == null && x.aceitou() == null && x.escolhaHorario() == null && x.antecipar() == null;
    }

    /** O cliente só cumprimentou ("oi", "bom dia"): nada sobre aparelho, defeito ou produto. */
    static boolean soCumprimento(Extracao x) {
        return x.intencao() == Llm.Intencao.ATENDIMENTO && x.aparelho() == null && x.modelo() == null && x.defeito() == null && x.produto() == null;
    }

    private static void abordagem(Estado e, Ferramentas f, List<UnidadeInfo> unidades, List<Saida> out, boolean soCumprimento) {
        if (e.defeito == null && e.aparelho == null && soCumprimento && e.tentativas == 0) {
            // primeiro contato sem pedido: pergunta em aberto (pode ser conserto, produto, garantia...) e espera o cliente
            e.tentativas++;
            if (e.nome == null) {
                e.pediuNome = true;
                out.add(Saida.texto("Com quem eu falo? 😊", false));
            } else {
                out.add(Saida.texto("Em que podemos te ajudar? 😊", false));
            }
            return;
        }
        if (e.defeito == null) {
            e.tentativas++;
            out.add(Saida.texto(e.aparelho == null ? "Me conta: qual é o aparelho (celular, tablet, notebook ou videogame) e o que está acontecendo com ele?"
                    : "E o que está acontecendo com o seu " + e.aparelho + "?", true));
            return;
        }
        e.tentativas = 0;
        out.add(Saida.texto("Entendi! Seu " + descricaoDoAparelho(e) + ": " + e.defeito + ".", true));
        if (e.unidadeId != null || unidades.isEmpty()) {
            triagem(e, f, out);
        } else {
            e.passo = Passo.UNIDADE;
            out.add(Saida.texto(perguntaUnidade(unidades), false));
        }
    }

    private static void triagem(Estado e, Ferramentas f, List<Saida> out) {
        // "queimou", "tá preta", "não aparece nada": a pergunta de triagem já está respondida, segue para o diagnóstico
        if (defeitoJaDetalhado(e.defeito)) {
            urgenciaENecessidade(e, f, out);
            return;
        }
        e.passo = Passo.TRIAGEM;
        e.tentativas = 0;
        out.add(Saida.texto("Só pra entender certinho 😊 " + perguntaTriagem(e.defeito), true));
    }

    private static final Pattern DETALHADO = Pattern.compile("queim|pret[ao]|apagad|nao aparece|sem imagem|nao acende|morreu|nao da sinal"
            + "|linha|mancha|listra|toque nao|touch nao|nao pega carga|so carrega|cabo torto");

    /** O cliente já contou como o defeito se mostra: a pergunta de triagem seria repetida. */
    static boolean defeitoJaDetalhado(String defeito) {
        return DETALHADO.matcher(norm(defeito)).find();
    }

    private static void urgenciaENecessidade(Estado e, Ferramentas f, List<Saida> out) {
        e.passo = Passo.NECESSIDADE;
        e.aceitou = null;
        e.tentativas = 0;
        String conhecimento = f.conhecimento(e.defeito).orElse(null);
        // texto fixo: reescrito, a IA trocava por "Verdade!", que soa estranho quando o cliente só disse o modelo
        out.add(Saida.texto(conhecimento != null ? "Entendi! " + conhecimento
                : "Entendi! Nesse tipo de problema, quanto antes um técnico avaliar, menor o risco de o defeito piorar.", false));
        out.add(Saida.texto("Olha só: se você pudesse ter um diagnóstico gratuito feito por um técnico experiente, numa loja confiável, e já sair sabendo o que precisa ser feito, faria sentido pra você?", true));
    }

    /** Devolve uma decisão pronta (horários ou passagem à equipe) ou null para o fluxo normal seguir. */
    private static Decisao necessidade(Estado e, Extracao x, Ferramentas f, List<UnidadeInfo> unidades, List<Saida> out, List<Acao> acoes) {
        if (x.aceitou() == null) {
            pedirDeNovo(e, "Posso reservar um diagnóstico gratuito pra você? É sem compromisso 😊", out);
            return null;
        }
        if (x.aceitou()) {
            e.aceitou = true;
            e.tentativas = 0;
            acoes.add(new Acao("TEMPERATURA", "Lead Quente", null));
            if (e.nome != null) return oferecerHorarios(e, f, unidades, out, acoes);
            e.passo = Passo.RESERVA_NOME;
            out.add(Saida.texto("Perfeito! Vou reservar uma vaga pra você 😊", true));
            out.add(Saida.texto("Qual é o seu nome para eu já deixar a ordem de serviço aberta?", true));
            return null;
        }
        e.aceitou = false;
        e.tentativas++;
        if (e.tentativas == 1) {
            out.add(Saida.texto("Entendo! O diagnóstico é gratuito e sem compromisso: você só fica sabendo o que o aparelho tem e decide depois.", true));
            out.add(Saida.texto("Posso reservar uma vaga pra você ver isso rapidinho?", true));
        } else {
            e.passo = Passo.FIM_NAO;
            e.tentativas = 0;
            out.add(Saida.texto("Sem problema! Fica à vontade. Se mudar de ideia, é só me chamar por aqui 😊", true));
            acoes.add(new Acao("MOVER", "Não fechado", null));
            acoes.add(new Acao("TAG", "Não fechado", null));
            acoes.add(new Acao("TEMPERATURA", "Lead Frio", null));
        }
        return null;
    }

    private static Decisao oferecerHorarios(Estado e, Ferramentas f, List<UnidadeInfo> unidades, List<Saida> out, List<Acao> acoes) {
        List<LocalDateTime> vagas = e.unidadeId == null ? List.of() : f.vagas(e.unidadeId, 2);
        if (vagas.isEmpty()) {
            e.passo = Passo.HUMANO;
            return passarParaEquipe(e, "sem vagas livres para agendar", "No momento não encontrei vagas livres. Vou pedir para a equipe te passar um horário!", out);
        }
        e.passo = Passo.HORARIOS;
        e.tentativas = 0;
        e.horarios = vagas.stream().map(LocalDateTime::toString).toList();
        LocalDateTime agora = f.agora();
        UnidadeInfo u = unidade(e, unidades);
        if (u == null) {
            e.passo = Passo.HUMANO;
            return passarParaEquipe(e, "sem unidade ativa", "No momento não encontrei uma loja disponível. Vou pedir para a equipe te ajudar!", out);
        }
        StringBuilder b = new StringBuilder((e.apresentou ? e.nome + ", na " : "Prazer, " + e.nome + "! Na ") + u.nome() + " tenho " + vagas.size() + (vagas.size() == 1 ? " horário livre:" : " horários livres:"));
        for (int i = 0; i < vagas.size(); i++) b.append('\n').append(i + 1).append(") ").append(quando(vagas.get(i), agora));
        out.add(Saida.texto(b.toString(), false));
        out.add(Saida.texto("Qual fica melhor pra você?", true));
        return entregar(out, acoes);
    }

    /** O horário só vale se for uma das vagas oferecidas ou outra vaga que realmente exista. */
    static LocalDateTime resolverHorario(String escolha, Estado e, Ferramentas f) {
        if (escolha == null) return null;
        List<LocalDateTime> oferecidos = e.horarios.stream().map(LocalDateTime::parse).toList();
        String c = escolha.strip();
        if (c.equals("1") || c.equals("2")) {
            int i = Integer.parseInt(c) - 1;
            return i < oferecidos.size() ? oferecidos.get(i) : null;
        }
        try {
            LocalDateTime dt = LocalDateTime.parse(c);
            return oferecidos.contains(dt) || f.temVaga(e.unidadeId, dt) ? dt : null;
        } catch (RuntimeException ignora) {
            // não é data completa: tenta como HH:MM
        }
        try {
            LocalTime hora = LocalTime.parse(c.length() == 4 ? "0" + c : c);
            for (LocalDateTime o : oferecidos) if (o.toLocalTime().equals(hora)) return o;
            for (LocalDateTime o : oferecidos) {
                LocalDateTime outro = o.toLocalDate().atTime(hora);
                if (f.temVaga(e.unidadeId, outro)) return outro;
            }
        } catch (RuntimeException ignora) {
            // horário que não deu para entender
        }
        return null;
    }

    private static Decisao escolherHorario(Estado e, Extracao x, String whatsapp, Ferramentas f, List<UnidadeInfo> unidades, List<Saida> out, List<Acao> acoes) {
        LocalDateTime escolhido = resolverHorario(x.escolhaHorario(), e, f);
        if (escolhido != null) {
            try {
                String modelo = e.modelo != null ? e.modelo : e.aparelho != null ? e.aparelho : "Não informado";
                AgendadoInfo ag = f.agendar(e.unidadeId, e.nome, whatsapp, null, modelo, e.defeito, escolhido);
                return confirmar(e, ag, escolhido, f, unidades, out, acoes);
            } catch (Erros.Conflito vagaOcupada) {
                out.add(Saida.texto("Esse horário acabou de ser ocupado 😅", true));
            }
        } else {
            out.add(Saida.texto("Não consegui entender qual horário você escolheu 😅", true));
        }
        e.tentativas++;
        if (e.tentativas > MAX_TENTATIVAS) {
            return passarParaEquipe(e, "não conseguiu fechar o horário", "Vou pedir para a equipe te passar um horário, só um instante!", List.of());
        }
        List<LocalDateTime> vagas = f.vagas(e.unidadeId, 2);
        if (vagas.isEmpty()) return passarParaEquipe(e, "sem vagas livres para agendar", "No momento não encontrei vagas livres. Vou pedir para a equipe te passar um horário!", out);
        e.horarios = vagas.stream().map(LocalDateTime::toString).toList();
        StringBuilder b = new StringBuilder("Tenho estes horários livres:");
        for (int i = 0; i < vagas.size(); i++) b.append('\n').append(i + 1).append(") ").append(quando(vagas.get(i), f.agora()));
        out.add(Saida.texto(b.toString(), false));
        out.add(Saida.texto("Qual você prefere?", true));
        return entregar(out, acoes);
    }

    private static Decisao confirmar(Estado e, AgendadoInfo ag, LocalDateTime inicio, Ferramentas f, List<UnidadeInfo> unidades, List<Saida> out, List<Acao> acoes) {
        UnidadeInfo u = unidade(e, unidades);
        String nomeLoja = u != null ? u.nome() : "loja";
        e.passo = Passo.HUMANO;
        e.agendamentoId = ag.agendamentoId();
        e.agendadoPara = inicio.toString();
        String quando = quando(inicio, f.agora());
        out.add(Saida.texto("Agendado, " + e.nome + "! ✅ " + capitalizar(quando) + " na " + nomeLoja + ". Sua ordem de serviço já está aberta: " + ag.numeroOs() + ".", false));
        out.add(Saida.texto("Vou te lembrar antes do horário, tá bom?", true));

        List<MidiaInfo> prova = f.provaSocial(e.unidadeId);
        if (!prova.isEmpty()) {
            out.add(Saida.texto("Olha o que nossos clientes falam da Lojas Andrade 👇", true));
            prova.forEach(m -> out.add(Saida.imagem(m.url(), m.legenda())));
        }
        if (u != null) {
            StringBuilder loc = new StringBuilder("📍 " + u.endereco());
            if (u.referencia() != null) loc.append("\nReferência: ").append(u.referencia());
            if (u.estacionamento() != null) loc.append("\nEstacionamento: ").append(u.estacionamento());
            if (u.mapaUrl() != null) loc.append("\n🗺️ ").append(u.mapaUrl());
            out.add(Saida.texto(loc.toString(), false));
        }
        f.mapa(e.unidadeId).forEach(m -> out.add(Saida.imagem(m.url(), m.legenda())));
        f.fachada(e.unidadeId).forEach(m -> out.add(Saida.imagem(m.url(), m.legenda() == null ? "Fachada da loja" : m.legenda())));
        out.add(Saida.texto("Fica bom pra você?", true));

        acoes.add(new Acao("AGENDOU", String.valueOf(ag.agendamentoId()), inicio.toString()));
        acoes.add(new Acao("MOVER", "Agendado", null));
        acoes.add(new Acao("TEMPERATURA", "Lead Quente", null));
        if (e.aparelho != null) acoes.add(new Acao("CAMPO", "Tipo de equipamento", e.aparelho));
        if (e.modelo != null) acoes.add(new Acao("CAMPO", "Modelo", e.modelo));
        acoes.add(new Acao("CAMPO", "Defeito", e.defeito));
        acoes.add(new Acao("CAMPO", "Data de agendamento", inicio.format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"))));
        acoes.add(new Acao("CAMPO", "Loja", nomeLoja));
        acoes.add(new Acao("RESUMO", descricaoDoAparelho(e) + ": " + e.defeito + ". Diagnóstico gratuito agendado para " + quando + " na " + nomeLoja + " (" + ag.numeroOs() + ").", null));
        return new Decisao(out, acoes, null, true);
    }


    // ---------- depois do agendamento ----------

    private static final DateTimeFormatter DATA_CURTA = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    /** Garantia: só informa o que está no cadastro da loja; quem acompanha o caso é a equipe. */
    private static Decisao garantia(Estado e, String whatsapp, Ferramentas f, List<Saida> out) {
        List<GarantiaInfo> gs = f.garantias(whatsapp);
        if (gs.isEmpty()) return passarParaEquipe(e, "pergunta de garantia", "Vou chamar alguém da equipe para verificar a sua garantia, só um instante!", out);
        LocalDate hoje = f.agora().toLocalDate();
        StringBuilder b = new StringBuilder("Encontrei no seu cadastro:");
        for (GarantiaInfo g : gs) {
            b.append("\n• ").append(g.descricao()).append(" — garantia até ").append(DATA_CURTA.format(g.fim())).append(g.fim().isBefore(hoje) ? " (vencida)" : " (vigente)");
        }
        List<Saida> s = new ArrayList<>(out);
        s.add(Saida.texto(b.toString(), false));
        Decisao d = passarParaEquipe(e, "garantia localizada: a equipe acompanha", "Vou chamar alguém da equipe para te ajudar com isso, só um instante!", s);
        return new Decisao(d.saidas(), List.of(new Acao("MOVER", "Garantia", null)), d.handoff(), false);
    }

    private static Decisao confirmarPresenca() {
        return new Decisao(List.of(Saida.texto("Perfeito, te esperamos! 😊", true)), List.of(new Acao("CAMPO", "Presença confirmada", "sim")), null, false);
    }

    private static Decisao cancelarHorario(Estado e, Ferramentas f, List<Saida> out) {
        if (e.agendamentoId == null) return passarParaEquipe(e, "pedido de remarcar ou cancelar", "Certo! Vou chamar alguém da equipe para ajustar o seu horário.", out);
        Long id = e.agendamentoId;
        f.cancelar(id);
        e.agendamentoId = null;
        e.agendadoPara = null;
        e.passo = Passo.FIM_NAO;
        e.tentativas = 0;
        List<Saida> s = new ArrayList<>(out);
        s.add(Saida.texto("Tudo bem, cancelei o seu horário. Se quiser reagendar, é só me chamar por aqui 😊", true));
        return entregar(s, List.of(new Acao("CANCELOU", String.valueOf(id), null), new Acao("MOVER", "Não fechado", null), new Acao("TEMPERATURA", "Lead Frio", null)));
    }

    private static String listaDeHorarios(List<LocalDateTime> vagas, LocalDateTime agora) {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < vagas.size(); i++) b.append(i == 0 ? "" : "\n").append(i + 1).append(") ").append(quando(vagas.get(i), agora));
        return b.toString();
    }

    private static LocalDateTime parseDataHora(String iso) {
        if (iso == null || iso.isBlank()) return null;
        try {
            return LocalDateTime.parse(iso);
        } catch (RuntimeException e) {
            return null;
        }
    }

    private static Decisao remarcarHorario(Estado e, Extracao x, Ferramentas f, List<UnidadeInfo> unidades, List<Saida> out) {
        UnidadeInfo u = unidade(e, unidades);
        if (e.agendamentoId == null || e.unidadeId == null || u == null) {
            return passarParaEquipe(e, "pedido de remarcar ou cancelar", "Certo! Vou chamar alguém da equipe para ajustar o seu horário.", out);
        }
        LocalDateTime atual = parseDataHora(e.agendadoPara);
        List<LocalDateTime> vagas = f.vagas(e.unidadeId, 6).stream().filter(v -> !v.equals(atual)).toList();
        List<Saida> s = new ArrayList<>(out);
        if (Boolean.TRUE.equals(x.antecipar()) && atual != null) {
            List<LocalDateTime> antes = vagas.stream().filter(v -> v.isBefore(atual)).toList();
            if (antes.isEmpty()) {
                s.add(Saida.texto("Não tenho horário livre antes do seu horário atual (" + quando(atual, f.agora()) + ").", false));
                s.add(Saida.texto("Prefere manter ou escolher outro dia?", true));
                return entregar(s, List.of());
            }
            vagas = antes;
        }
        vagas = vagas.stream().limit(2).toList();
        if (vagas.isEmpty()) {
            return passarParaEquipe(e, "sem vagas livres para remarcar", "No momento não encontrei outro horário livre; vou pedir para a equipe te ajudar!", out);
        }
        e.passo = Passo.REMARCAR;
        e.tentativas = 0;
        e.horarios = vagas.stream().map(LocalDateTime::toString).toList();
        s.add(Saida.texto("Sem problema! Na " + u.nome() + " tenho estes horários livres:\n" + listaDeHorarios(vagas, f.agora()), false));
        s.add(Saida.texto("Qual prefere?", true));
        return entregar(s, List.of());
    }

    private static Decisao escolherNovoHorario(Estado e, Extracao x, Ferramentas f, List<UnidadeInfo> unidades, List<Saida> out) {
        UnidadeInfo u = unidade(e, unidades);
        if (u == null) {
            return passarParaEquipe(e, "sem unidade ativa", "No momento não encontrei uma loja disponível; vou pedir para a equipe te ajudar!", out);
        }
        LocalDateTime escolhido = resolverHorario(x.escolhaHorario(), e, f);
        List<Saida> s = new ArrayList<>(out);
        if (escolhido != null) {
            try {
                f.remarcar(e.agendamentoId, escolhido);
                e.agendadoPara = escolhido.toString();
                e.passo = Passo.HUMANO;
                e.horarios = List.of();
                s.add(Saida.texto("Remarcado! ✅ " + capitalizar(quando(escolhido, f.agora())) + " na " + u.nome() + ".", false));
                s.add(Saida.texto("Fica bom pra você?", true));
                return entregar(s, List.of(new Acao("REMARCOU", String.valueOf(e.agendamentoId), escolhido.toString()),
                        new Acao("CAMPO", "Data de agendamento", escolhido.format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"))), new Acao("MOVER", "Agendado", null)));
            } catch (Erros.Conflito ocupado) {
                s.add(Saida.texto("Esse horário acabou de ser ocupado 😅", true));
            }
        } else {
            s.add(Saida.texto("Não consegui entender qual horário você escolheu 😅", true));
        }
        e.tentativas++;
        if (e.tentativas > MAX_TENTATIVAS) return passarParaEquipe(e, "não conseguiu fechar o novo horário", "Vou pedir para a equipe te ajudar com o horário, só um instante!", List.of());
        LocalDateTime atual = parseDataHora(e.agendadoPara);
        List<LocalDateTime> vagas = f.vagas(e.unidadeId, 3).stream().filter(v -> !v.equals(atual)).limit(2).toList();
        if (vagas.isEmpty()) return passarParaEquipe(e, "sem vagas livres para remarcar", "No momento não encontrei outro horário livre; vou pedir para a equipe te ajudar!", s);
        e.horarios = vagas.stream().map(LocalDateTime::toString).toList();
        s.add(Saida.texto("Tenho estes horários livres:\n" + listaDeHorarios(vagas, f.agora()), false));
        s.add(Saida.texto("Qual você prefere?", true));
        return entregar(s, List.of());
    }

    private static String capitalizar(String s) {
        return s.isEmpty() ? s : Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }
}
