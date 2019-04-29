"""Interfaz de línea de comandos para open-radio-interferometer.
Command-line interface for open-radio-interferometer.
"""

import click
import numpy as np
from rich.console import Console
from rich.panel import Panel

console = Console()

_MESSAGES = {
    "es": {
        "banner": "[bold green]open-radio-interferometer[/bold green] - Demostración completa",
        "step1": "[yellow]1. Creando arreglo de antenas...[/yellow]",
        "step2": "[yellow]2. Definiendo observación y modelo de cielo...[/yellow]",
        "step3": "[yellow]3. Simulando visibilidades verdaderas...[/yellow]",
        "gen": "Se generaron {n_time} integraciones para {n_bl} líneas de base.",
        "step4": "[yellow]4. Inyectando errores de fase por antena (corrupción)...[/yellow]",
        "step5": "[yellow]5. Verificando fase de clausura...[/yellow]",
        "cp_true": "Fase de clausura media (verdadera): {val:.2f} deg",
        "cp_corrupt": "Fase de clausura media (corrompida): {val:.2f} deg",
        "cp_note": "Nota: los errores de fase por antena se cancelan exactamente en la fase de clausura.",
        "step6": "[yellow]6. Calibrando visibilidades...[/yellow]",
        "rec_a1": "Fase recuperada de A1: {val:.2f} deg (esperada: 45.00)",
        "step7": "[yellow]7. Sintetizando imágenes (Dirty Image y PSF)...[/yellow]",
        "dirty_peak": "Pico de Dirty Image: {val:.2f} Jy/beam",
        "step8": "[yellow]8. Aplicando deconvolución (Högbom CLEAN)...[/yellow]",
        "res_peak": "Pico residual: {val:.2f} Jy/beam",
        "done": "[bold green]Demostración completada correctamente.[/bold green]",
        "t_dirty": "Dirty Image (Imagen sucia)",
        "t_psf": "PSF (Dirty Beam)",
        "t_model": "Modelo CLEAN",
        "t_restored": "Imagen restaurada",
        "saved": "Gráfico guardado en demo_output.png",
    },
    "en": {
        "banner": "[bold green]open-radio-interferometer[/bold green] - Flagship Demo",
        "step1": "[yellow]1. Creating Array...[/yellow]",
        "step2": "[yellow]2. Defining Observation and Sky Model...[/yellow]",
        "step3": "[yellow]3. Simulating True Visibilities...[/yellow]",
        "gen": "Generated {n_time} integrations for {n_bl} baselines.",
        "step4": "[yellow]4. Injecting Antenna Phase Errors (Corruption)...[/yellow]",
        "step5": "[yellow]5. Checking Closure Phase...[/yellow]",
        "cp_true": "Mean closure phase (true): {val:.2f} deg",
        "cp_corrupt": "Mean closure phase (corrupted): {val:.2f} deg",
        "cp_note": "Note: Antenna-based phase errors cancel perfectly in closure phase!",
        "step6": "[yellow]6. Calibrating Visibilities...[/yellow]",
        "rec_a1": "Recovered A1 phase: {val:.2f} deg (Expected: 45.00)",
        "step7": "[yellow]7. Imaging (Dirty Image & PSF)...[/yellow]",
        "dirty_peak": "Dirty image peak: {val:.2f} Jy/beam",
        "step8": "[yellow]8. Deconvolution (Högbom CLEAN)...[/yellow]",
        "res_peak": "Residual peak: {val:.2f} Jy/beam",
        "done": "[bold green]Demo completed successfully![/bold green]",
        "t_dirty": "Dirty Image",
        "t_psf": "PSF",
        "t_model": "CLEAN Model",
        "t_restored": "Restored Image",
        "saved": "Saved plot to demo_output.png",
    },
}


@click.group()
def cli():
    """open-radio-interferometer: Laboratorio abierto de radiointerferometría de extremo a extremo. / A transparent, end-to-end radio interferometer laboratory."""
    pass


@cli.command()
@click.option(
    "--lang",
    type=click.Choice(["es", "en"], case_sensitive=False),
    default="es",
    show_default=True,
    help="Idioma de salida / Output language.",
)
def demo(lang):
    """Ejecuta la demostración completa de extremo a extremo. / Runs the flagship demonstration."""
    msg = _MESSAGES[lang.lower()]
    console.print(Panel.fit(msg["banner"]))

    # 1. Create Array
    from ..core.array import Array
    from ..core.antenna import Antenna
    from ..data.observation import Observation
    from ..data.sky_model import SkyModel, PointSource
    from ..simulation.simulator import Simulator
    from ..processing.imaging import direct_dft_imager, direct_dft_psf
    from ..processing.deconvolution import hogbom_clean, restore_image

    console.print(msg["step1"])
    antennas = [
        Antenna(name="A0", id=0, x=0.0, y=0.0, z=0.0, frame="ENU"),
        Antenna(name="A1", id=1, x=100.0, y=50.0, z=0.0, frame="ENU"),
        Antenna(name="A2", id=2, x=-50.0, y=120.0, z=0.0, frame="ENU"),
        Antenna(name="A3", id=3, x=20.0, y=-80.0, z=0.0, frame="ENU"),
    ]
    array = Array(name="DemoArray", latitude=0.0, longitude=0.0, height=0.0, antennas=antennas)

    console.print(msg["step2"])
    obs = Observation(
        array_name="DemoArray",
        target_name="DemoTarget",
        phase_center_ra=0.0,
        phase_center_dec=45.0,
        start_time="2022-01-01T00:00:00",
        end_time="2022-01-01T04:00:00",
        center_frequency=1e9,
        bandwidth=1e6,
        integration_time=600.0,
    )

    sky = SkyModel(
        sources=[
            PointSource(ra=0.0, dec=45.0, flux=10.0, reference_frequency=1e9),
            PointSource(ra=0.5, dec=45.5, flux=5.0, reference_frequency=1e9),
        ]
    )

    console.print(msg["step3"])
    sim = Simulator(array, obs, sky)
    vis_true = sim.simulate_visibilities()
    console.print(msg["gen"].format(n_time=vis_true.data.time.size, n_bl=vis_true.data.baseline.size))

    console.print(msg["step4"])
    vis_corrupt = vis_true.copy(deep=True)
    gains_true = {
        "A0": 1.0,
        "A1": np.exp(1j * np.radians(45)),
        "A2": np.exp(1j * np.radians(-30)),
        "A3": 1.0,
    }
    baselines = vis_corrupt.data.baseline.values
    for b_idx, b in enumerate(baselines):
        a1, a2 = b.split("-")
        gp = gains_true[a1]
        gq = gains_true[a2]
        vis_corrupt.data["vis"][:, b_idx, 0, 0] *= gp * np.conj(gq)

    from ..diagnostics.closure import calculate_closure_phase

    console.print(msg["step5"])
    cp_true = calculate_closure_phase(vis_true.data, "A0", "A1", "A2")
    cp_corrupt = calculate_closure_phase(vis_corrupt.data, "A0", "A1", "A2")
    console.print(msg["cp_true"].format(val=np.degrees(np.mean(cp_true))))
    console.print(msg["cp_corrupt"].format(val=np.degrees(np.mean(cp_corrupt))))
    console.print(msg["cp_note"])

    from ..processing.calibration import solve_gains, apply_calibration

    console.print(msg["step6"])
    sol = solve_gains(vis_corrupt.data, vis_true.data, ref_ant="A0")
    vis_cal = apply_calibration(vis_corrupt, sol)

    a1_idx = sol["antennas"].index("A1")
    console.print(msg["rec_a1"].format(val=np.degrees(np.angle(sol["gains"][0, a1_idx]))))

    console.print(msg["step7"])
    l_coords = np.linspace(-0.02, 0.02, 64)
    m_coords = np.linspace(-0.02, 0.02, 64)

    dirty = direct_dft_imager(vis_cal.data, l_coords, m_coords)
    psf = direct_dft_psf(vis_cal.data, l_coords, m_coords)

    console.print(msg["dirty_peak"].format(val=np.max(dirty)))

    console.print(msg["step8"])
    model, residual = hogbom_clean(dirty, psf, gain=0.1, threshold=0.1, max_iters=100)

    console.print(msg["res_peak"].format(val=np.max(residual)))

    restored = restore_image(model, residual, psf)

    console.print(msg["done"])

    import matplotlib.pyplot as plt

    fig, axs = plt.subplots(2, 2, figsize=(10, 10))
    axs[0, 0].imshow(dirty, origin="lower", extent=[-0.02, 0.02, -0.02, 0.02])
    axs[0, 0].set_title(msg["t_dirty"])
    axs[0, 1].imshow(psf, origin="lower", extent=[-0.02, 0.02, -0.02, 0.02])
    axs[0, 1].set_title(msg["t_psf"])
    axs[1, 0].imshow(model, origin="lower", extent=[-0.02, 0.02, -0.02, 0.02])
    axs[1, 0].set_title(msg["t_model"])
    axs[1, 1].imshow(restored, origin="lower", extent=[-0.02, 0.02, -0.02, 0.02])
    axs[1, 1].set_title(msg["t_restored"])
    plt.savefig("demo_output.png")
    console.print(msg["saved"])


if __name__ == "__main__":
    cli()
