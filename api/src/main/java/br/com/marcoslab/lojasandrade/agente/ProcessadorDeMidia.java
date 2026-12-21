package br.com.marcoslab.lojasandrade.agente;

import br.com.marcoslab.lojasandrade.crm.Mensagem;

import java.util.Optional;

/** Transforma o que o cliente mandou (texto, áudio, foto) em texto para a agente entender. Vazio = não deu para entender. */
public interface ProcessadorDeMidia {

    Optional<String> textoDe(Mensagem mensagem);
}
