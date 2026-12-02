package br.com.aloseguro.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Códigos de recuperação de senha ("Esqueceu sua senha?").
 *
 * Cada pedido gera um código de 6 dígitos, válido por alguns minutos e com poucas tentativas.
 * O código fica só em memória, porque é temporário e de uso único.
 *
 * Num sistema real o código iria por e-mail. Como este projeto não tem serviço de e-mail,
 * em modo de demonstração (aloseguro.senha.mostrar-codigo=true) ele é devolvido para a tela.
 */
@Component
public class RecuperacaoSenha {

    private record Pedido(String codigo, Instant expiraEm, int tentativas) {
    }

    private static final int MAXIMO_TENTATIVAS = 5;

    private final SecureRandom aleatorio = new SecureRandom();
    private final Map<String, Pedido> porEmail = new ConcurrentHashMap<>();
    private final Duration validade;

    public RecuperacaoSenha(@Value("${aloseguro.senha.validade-codigo-minutos:15}") long validadeMinutos) {
        this.validade = Duration.ofMinutes(validadeMinutos);
    }

    /** Gera um código novo para o e-mail (um pedido novo substitui o anterior). */
    public String gerar(String email) {
        String codigo = String.format("%06d", aleatorio.nextInt(1_000_000));
        porEmail.put(chave(email), new Pedido(codigo, Instant.now().plus(validade), 0));
        return codigo;
    }

    /**
     * Confere o código. Se estiver certo, ele é apagado (só pode ser usado uma vez).
     * Depois de 5 tentativas erradas ou do prazo, o pedido é descartado.
     */
    public boolean validar(String email, String codigo) {
        String chave = chave(email);
        Pedido pedido = porEmail.get(chave);
        if (pedido == null) {
            return false;
        }
        if (Instant.now().isAfter(pedido.expiraEm()) || pedido.tentativas() >= MAXIMO_TENTATIVAS) {
            porEmail.remove(chave);
            return false;
        }
        if (pedido.codigo().equals(codigo)) {
            porEmail.remove(chave);
            return true;
        }
        porEmail.put(chave, new Pedido(pedido.codigo(), pedido.expiraEm(), pedido.tentativas() + 1));
        return false;
    }

    public long getValidadeMinutos() {
        return validade.toMinutes();
    }

    private static String chave(String email) {
        return email == null ? "" : email.trim().toLowerCase();
    }
}
