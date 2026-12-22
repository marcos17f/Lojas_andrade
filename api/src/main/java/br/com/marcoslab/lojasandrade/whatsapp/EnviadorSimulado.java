package br.com.marcoslab.lojasandrade.whatsapp;

import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;

/** Sem WHATSAPP_ACCESS_TOKEN nem EVOLUTION_URL nada sai de verdade: o envio só fica guardado em memória (testes e demonstração). */
@Component
@ConditionalOnExpression("'${app.whatsapp.access-token:}'.isEmpty() and '${app.whatsapp.evolution.url:}'.isEmpty()")
public class EnviadorSimulado implements EnviadorWhatsApp {

    public record Enviado(String para, String tipo, String conteudo) {
    }

    private static final int MAX_REGISTROS = 1000;
    private final List<Enviado> enviados = new CopyOnWriteArrayList<>();

    private String registrar(String para, String tipo, String conteudo) {
        while (enviados.size() >= MAX_REGISTROS) enviados.remove(0);
        enviados.add(new Enviado(para, tipo, conteudo));
        return "wamid.sim." + UUID.randomUUID();
    }

    @Override
    public String enviarTexto(String para, String texto) {
        return registrar(para, "texto", texto);
    }

    @Override
    public String enviarImagem(String para, String url, String legenda) {
        return registrar(para, "imagem", url);
    }

    @Override
    public String enviarModelo(String para, String nomeModelo, List<String> parametros, String textoRenderizado) {
        return registrar(para, "modelo", nomeModelo + parametros);
    }

    public List<Enviado> enviados() {
        return List.copyOf(enviados);
    }

    public void limpar() {
        enviados.clear();
    }
}
