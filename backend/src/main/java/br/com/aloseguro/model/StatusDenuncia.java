package br.com.aloseguro.model;

/**
 * Situação de uma denúncia, calculada pela quantidade de pessoas diferentes que denunciaram
 * o mesmo número. Não depende de um moderador: a própria comunidade confirma.
 */
public enum StatusDenuncia {
    RECEBIDA("Recebida", "Só você denunciou este número até agora."),
    EM_ANALISE("Em análise", "Outra pessoa também denunciou este número."),
    CONFIRMADA("Confirmada pela comunidade", "3 ou mais pessoas diferentes denunciaram este número.");

    /** Quantas pessoas diferentes precisam denunciar para a denúncia ser confirmada. */
    public static final long PESSOAS_PARA_CONFIRMAR = 3;

    private final String descricao;
    private final String explicacao;

    StatusDenuncia(String descricao, String explicacao) {
        this.descricao = descricao;
        this.explicacao = explicacao;
    }

    public static StatusDenuncia porPessoas(long pessoasQueDenunciaram) {
        if (pessoasQueDenunciaram >= PESSOAS_PARA_CONFIRMAR) {
            return CONFIRMADA;
        }
        return pessoasQueDenunciaram == 2 ? EM_ANALISE : RECEBIDA;
    }

    public String getDescricao() {
        return descricao;
    }

    public String getExplicacao() {
        return explicacao;
    }
}
