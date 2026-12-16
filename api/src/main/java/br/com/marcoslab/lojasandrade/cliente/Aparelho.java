package br.com.marcoslab.lojasandrade.cliente;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "aparelho")
public class Aparelho {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "cliente_id", nullable = false)
    private Long clienteId;
    @Column(nullable = false)
    private String marca;
    @Column(nullable = false)
    private String modelo;
    private String imei;

    public Aparelho() {
    }

    public Aparelho(Long clienteId, String marca, String modelo, String imei) {
        this.clienteId = clienteId;
        this.marca = marca;
        this.modelo = modelo;
        this.imei = imei;
    }

    public Long getId() { return id; }
    public Long getClienteId() { return clienteId; }
    public String getMarca() { return marca; }
    public String getModelo() { return modelo; }
    public String getImei() { return imei; }
}
