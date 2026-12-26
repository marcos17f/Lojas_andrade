package br.com.marcoslab.lojasandrade.crm;

import br.com.marcoslab.lojasandrade.crm.CrmRepos.CardRepository;
import br.com.marcoslab.lojasandrade.crm.CrmRepos.ColunaRepository;
import br.com.marcoslab.lojasandrade.crm.Mensagem.Tipo;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** Funil sem etapas (apagadas por engano) não pode fazer a mensagem do cliente sumir. Banco próprio: apaga etapas sem afetar os outros testes. */
@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:funilvazio;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DEFAULT_NULL_ORDERING=HIGH")
class FunilVazioTest {

    @Autowired
    CrmService crm;
    @Autowired
    ColunaRepository colunas;
    @Autowired
    CardRepository cards;

    @Test
    void mensagemNoFunilSemEtapasRecriaNovoLeadEGuardaOCard() {
        colunas.deleteAll(colunas.findByFunilIdOrderByPosicao(crm.funilPadrao().getId()));

        var r = crm.registrarEntrada(new CrmService.Entrada("5589990077001", "Cliente", "wamid." + UUID.randomUUID(), Tipo.TEXTO, "oi", null, null, null));

        assertThat(r.nova()).isTrue();
        var etapas = colunas.findByFunilIdOrderByPosicao(crm.funilPadrao().getId());
        assertThat(etapas).extracting(Coluna::getNome).containsExactly("Novo lead");
        assertThat(cards.findByConversaId(r.conversa().getId())).isPresent()
                .get().extracting(Card::getColunaId).isEqualTo(etapas.get(0).getId());
    }
}
