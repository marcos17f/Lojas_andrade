package br.com.marcoslab.lojasandrade.produto;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

/** Uma linha do histórico do estoque: quanto mudou ({@code quantidade}, com sinal) e o saldo que ficou. */
@Entity
@Table(name = "movimento_estoque")
public class MovimentoEstoque {

    public enum Tipo { ENTRADA, SAIDA, BALANCO, VENDA, OS }

    public interface MovimentoRepository extends JpaRepository<MovimentoEstoque, Long> {
        List<MovimentoEstoque> findTop500ByCriadoEmBetweenOrderByIdDesc(LocalDateTime de, LocalDateTime ate);

        List<MovimentoEstoque> findTop500ByProdutoIdAndCriadoEmBetweenOrderByIdDesc(Long produtoId, LocalDateTime de, LocalDateTime ate);
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "produto_id", nullable = false)
    private Long produtoId;
    @Column(name = "unidade_id", nullable = false)
    private Long unidadeId;
    @Column(nullable = false)
    private String tipo;
    @Column(nullable = false)
    private int quantidade;
    @Column(nullable = false)
    private int saldo;
    private String motivo;
    private String usuario;
    @Column(name = "criado_em", nullable = false)
    private LocalDateTime criadoEm;

    protected MovimentoEstoque() {
    }

    public MovimentoEstoque(Long produtoId, Long unidadeId, Tipo tipo, int quantidade, int saldo, String motivo, String usuario, LocalDateTime criadoEm) {
        this.produtoId = produtoId;
        this.unidadeId = unidadeId;
        this.tipo = tipo.name();
        this.quantidade = quantidade;
        this.saldo = saldo;
        this.motivo = motivo == null || motivo.length() <= 200 ? motivo : motivo.substring(0, 200);
        this.usuario = usuario;
        this.criadoEm = criadoEm;
    }

    public Long getId() { return id; }
    public Long getProdutoId() { return produtoId; }
    public Long getUnidadeId() { return unidadeId; }
    public Tipo getTipo() { return Tipo.valueOf(tipo); }
    public int getQuantidade() { return quantidade; }
    public int getSaldo() { return saldo; }
    public String getMotivo() { return motivo; }
    public String getUsuario() { return usuario; }
    public LocalDateTime getCriadoEm() { return criadoEm; }
}
