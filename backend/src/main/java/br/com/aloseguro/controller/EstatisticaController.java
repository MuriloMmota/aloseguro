package br.com.aloseguro.controller;

import br.com.aloseguro.dto.ConsultaDtos.EstatisticasResponse;
import br.com.aloseguro.service.EstatisticaService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Painel das denúncias (exige login, como o ranking). */
@RestController
@RequestMapping("/api/estatisticas")
public class EstatisticaController {

    private final EstatisticaService estatisticaService;

    public EstatisticaController(EstatisticaService estatisticaService) {
        this.estatisticaService = estatisticaService;
    }

    /** GET /api/estatisticas?dias=30 — totais, denúncias por dia, por tópico, por estado e os mais denunciados. */
    @GetMapping
    public EstatisticasResponse estatisticas(@RequestParam(defaultValue = "30") int dias) {
        return estatisticaService.calcular(dias);
    }
}
