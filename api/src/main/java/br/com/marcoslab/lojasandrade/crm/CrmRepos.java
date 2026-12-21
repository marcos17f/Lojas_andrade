package br.com.marcoslab.lojasandrade.crm;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/** Repositórios do CRM num só lugar (o controller e o serviço usam os mesmos). */
public final class CrmRepos {

    private CrmRepos() {
    }

    public interface ConversaRepository extends JpaRepository<Conversa, Long> {
        Optional<Conversa> findFirstByWhatsappIn(Collection<String> whatsapps);
    }

    public interface MensagemRepository extends JpaRepository<Mensagem, Long> {
        Optional<Mensagem> findByWamid(String wamid);

        List<Mensagem> findByConversaIdOrderByCriadaEmAscIdAsc(Long conversaId);

        List<Mensagem> findByCriadaEmAfter(java.time.LocalDateTime desde);
    }

    public interface FunilRepository extends JpaRepository<Funil, Long> {
        Optional<Funil> findFirstByOrderByIdAsc();
    }

    public interface ColunaRepository extends JpaRepository<Coluna, Long> {
        List<Coluna> findByFunilIdOrderByPosicao(Long funilId);
    }

    public interface CardRepository extends JpaRepository<Card, Long> {
        List<Card> findByColunaId(Long colunaId);

        Optional<Card> findByConversaId(Long conversaId);
    }

    public interface TagRepository extends JpaRepository<Tag, Long> {
        Optional<Tag> findByNome(String nome);
    }

    public interface CardTagRepository extends JpaRepository<CardTag, Long> {
        List<CardTag> findByCardId(Long cardId);

        Optional<CardTag> findByCardIdAndTagId(Long cardId, Long tagId);
    }

    public interface CampoRepository extends JpaRepository<CampoCard, Long> {
        List<CampoCard> findByCardId(Long cardId);

        Optional<CampoCard> findByCardIdAndChave(Long cardId, String chave);
    }
}
