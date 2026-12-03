package br.com.aloseguro.service;

import br.com.aloseguro.dto.ConsultaDtos.ContagemResponse;
import br.com.aloseguro.dto.ConsultaDtos.DiaResponse;
import br.com.aloseguro.dto.ConsultaDtos.EstatisticasResponse;
import br.com.aloseguro.model.Denuncia;
import br.com.aloseguro.model.TagRelato;
import br.com.aloseguro.model.TipoLinha;
import br.com.aloseguro.repository.DenunciaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Painel (dashboard) das denúncias: totais, denúncias por dia, por tópico, por estado e por tipo de linha.
 * As contas são feitas em memória a partir das denúncias do período.
 */
@Service
public class EstatisticaService {

    private static final ZoneId FUSO = ZoneId.of("America/Sao_Paulo");

    /** DDD → estado (UF). */
    private static final Map<String, String> UF_POR_DDD = new LinkedHashMap<>();

    static {
        registrar("SP", "11", "12", "13", "14", "15", "16", "17", "18", "19");
        registrar("RJ", "21", "22", "24");
        registrar("ES", "27", "28");
        registrar("MG", "31", "32", "33", "34", "35", "37", "38");
        registrar("PR", "41", "42", "43", "44", "45", "46");
        registrar("SC", "47", "48", "49");
        registrar("RS", "51", "53", "54", "55");
        registrar("DF", "61");
        registrar("GO", "62", "64");
        registrar("TO", "63");
        registrar("MT", "65", "66");
        registrar("MS", "67");
        registrar("AC", "68");
        registrar("RO", "69");
        registrar("BA", "71", "73", "74", "75", "77");
        registrar("SE", "79");
        registrar("PE", "81", "87");
        registrar("AL", "82");
        registrar("PB", "83");
        registrar("RN", "84");
        registrar("CE", "85", "88");
        registrar("PI", "86", "89");
        registrar("PA", "91", "93", "94");
        registrar("AM", "92", "97");
        registrar("RR", "95");
        registrar("AP", "96");
        registrar("MA", "98", "99");
    }

    private static void registrar(String uf, String... ddds) {
        for (String ddd : ddds) {
            UF_POR_DDD.put(ddd, uf);
        }
    }

    private final DenunciaRepository denuncias;
    private final DenunciaService denunciaService;

    public EstatisticaService(DenunciaRepository denuncias, DenunciaService denunciaService) {
        this.denuncias = denuncias;
        this.denunciaService = denunciaService;
    }

    @Transactional(readOnly = true)
    public EstatisticasResponse calcular(int dias) {
        int diasValidos = Math.max(1, Math.min(dias, 365));
        LocalDate hoje = LocalDate.now(FUSO);
        LocalDate primeiroDia = hoje.minusDays(diasValidos - 1L);
        Instant desde = Instant.now().minus(Duration.ofDays(diasValidos));
        List<Denuncia> lista = denuncias.buscarDesde(desde);

        Map<LocalDate, Long> porDia = new LinkedHashMap<>();
        for (LocalDate d = primeiroDia; !d.isAfter(hoje); d = d.plusDays(1)) {
            porDia.put(d, 0L);
        }
        Map<TagRelato, Long> porTopico = new LinkedHashMap<>();
        Map<String, Long> porEstado = new LinkedHashMap<>();
        Map<TipoLinha, Long> porTipoLinha = new LinkedHashMap<>();
        Set<Long> numeros = new HashSet<>();
        Set<Long> pessoas = new HashSet<>();
        long pelaIa = 0;

        for (Denuncia d : lista) {
            LocalDate dia = d.getCriadoEm().atZone(FUSO).toLocalDate();
            porDia.computeIfPresent(dia, (k, v) -> v + 1);
            for (TagRelato tag : d.getTags()) {
                porTopico.merge(tag, 1L, Long::sum);
            }
            porEstado.merge(estado(d.getNumero().getDdd()), 1L, Long::sum);
            if (d.getNumero().getTipoLinha() != null) {
                porTipoLinha.merge(d.getNumero().getTipoLinha(), 1L, Long::sum);
            }
            numeros.add(d.getNumero().getId());
            pessoas.add(d.getUsuario().getId());
            if ("IA".equals(d.getTagsOrigem())) {
                pelaIa++;
            }
        }

        List<DiaResponse> serie = new ArrayList<>();
        porDia.forEach((dia, qtd) -> serie.add(new DiaResponse(dia, qtd)));

        List<ContagemResponse> topicos = porTopico.entrySet().stream()
                .map(e -> new ContagemResponse(e.getKey().name(), e.getKey().getDescricao(), e.getValue()))
                .sorted(Comparator.comparingLong(ContagemResponse::quantidade).reversed())
                .toList();
        List<ContagemResponse> estados = porEstado.entrySet().stream()
                .map(e -> new ContagemResponse(e.getKey(), e.getKey(), e.getValue()))
                .sorted(Comparator.comparingLong(ContagemResponse::quantidade).reversed())
                .toList();
        List<ContagemResponse> linhas = porTipoLinha.entrySet().stream()
                .map(e -> new ContagemResponse(e.getKey().name(), e.getKey().getDescricao(), e.getValue()))
                .sorted(Comparator.comparingLong(ContagemResponse::quantidade).reversed())
                .toList();

        return new EstatisticasResponse(diasValidos, lista.size(), numeros.size(), pessoas.size(), pelaIa,
                serie, topicos, estados, linhas, denunciaService.ranking(diasValidos, 10));
    }

    static String estado(String ddd) {
        if (ddd == null) {
            return "Outros";
        }
        return UF_POR_DDD.getOrDefault(ddd, "Outros");
    }
}
