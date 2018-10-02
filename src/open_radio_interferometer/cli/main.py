import click
import numpy as np
from rich.console import Console
from rich.panel import Panel

console = Console()

@click.group()
def cli():
    """open-radio-interferometer: A transparent, end-to-end radio interferometer laboratory."""
    pass

@cli.command()
def demo():
    """Runs the flagship demonstration."""
    console.print(Panel.fit("[bold green]open-radio-interferometer[/bold green] - Flagship Demo"))
    
    # 1. Create Array
    from ..core.array import Array
    from ..core.antenna import Antenna
    from ..data.observation import Observation
    from ..data.sky_model import SkyModel, PointSource
    from ..simulation.simulator import Simulator
    from ..processing.imaging import direct_dft_imager, direct_dft_psf
    from ..processing.deconvolution import hogbom_clean, restore_image
    from astropy.time import Time
    
    console.print("[yellow]1. Creating Array...[/yellow]")
    antennas = [
        Antenna(name="A0", id=0, x=0.0, y=0.0, z=0.0, frame="ENU"),
        Antenna(name="A1", id=1, x=100.0, y=50.0, z=0.0, frame="ENU"),
        Antenna(name="A2", id=2, x=-50.0, y=120.0, z=0.0, frame="ENU"),
        Antenna(name="A3", id=3, x=20.0, y=-80.0, z=0.0, frame="ENU"),
    ]
    array = Array(name="DemoArray", latitude=0.0, longitude=0.0, height=0.0, antennas=antennas)
    
    console.print("[yellow]2. Defining Observation and Sky Model...[/yellow]")
    obs = Observation(
        array_name="DemoArray",
        target_name="DemoTarget",
        phase_center_ra=0.0,
        phase_center_dec=45.0,
        start_time="2026-01-01T00:00:00",
        end_time="2026-01-01T04:00:00",
        center_frequency=1e9,
        bandwidth=1e6,
        integration_time=600.0
    )
    
    sky = SkyModel(sources=[
        PointSource(ra=0.0, dec=45.0, flux=10.0, reference_frequency=1e9),
        PointSource(ra=0.5, dec=45.5, flux=5.0, reference_frequency=1e9)
    ])
    
    console.print("[yellow]3. Simulating True Visibilities...[/yellow]")
    sim = Simulator(array, obs, sky)
    vis_true = sim.simulate_visibilities()
    console.print(f"Generated {vis_true.data.time.size} integrations for {vis_true.data.baseline.size} baselines.")
    
    console.print("[yellow]4. Injecting Antenna Phase Errors (Corruption)...[/yellow]")
    vis_corrupt = vis_true.copy(deep=True)
    # Let's add a phase error of 45 deg to A1 and -30 deg to A2
    # V_obs = V_true * g_p * conj(g_q)
    gains_true = {'A0': 1.0, 'A1': np.exp(1j * np.radians(45)), 'A2': np.exp(1j * np.radians(-30)), 'A3': 1.0}
    baselines = vis_corrupt.data.baseline.values
    for b_idx, b in enumerate(baselines):
        a1, a2 = b.split('-')
        gp = gains_true[a1]
        gq = gains_true[a2]
        vis_corrupt.data['vis'][:, b_idx, 0, 0] *= (gp * np.conj(gq))

    from ..diagnostics.closure import calculate_closure_phase
    console.print("[yellow]5. Checking Closure Phase...[/yellow]")
    cp_true = calculate_closure_phase(vis_true.data, "A0", "A1", "A2")
    cp_corrupt = calculate_closure_phase(vis_corrupt.data, "A0", "A1", "A2")
    console.print(f"Mean closure phase (true): {np.degrees(np.mean(cp_true)):.2f} deg")
    console.print(f"Mean closure phase (corrupted): {np.degrees(np.mean(cp_corrupt)):.2f} deg")
    console.print("Note: Antenna-based phase errors cancel perfectly in closure phase!")

    from ..processing.calibration import solve_gains, apply_calibration
    console.print("[yellow]6. Calibrating Visibilities...[/yellow]")
    sol = solve_gains(vis_corrupt.data, vis_true.data, ref_ant='A0')
    vis_cal = apply_calibration(vis_corrupt, sol)
    
    a1_idx = sol['antennas'].index('A1')
    console.print(f"Recovered A1 phase: {np.degrees(np.angle(sol['gains'][0, a1_idx])):.2f} deg (Expected: 45.00)")
    
    console.print("[yellow]7. Imaging (Dirty Image & PSF)...[/yellow]")
    # Define a small image
    l_coords = np.linspace(-0.02, 0.02, 64)
    m_coords = np.linspace(-0.02, 0.02, 64)
    
    dirty = direct_dft_imager(vis_cal.data, l_coords, m_coords)
    psf = direct_dft_psf(vis_cal.data, l_coords, m_coords)
    
    console.print(f"Dirty image peak: {np.max(dirty):.2f} Jy/beam")
    
    console.print("[yellow]8. Deconvolution (Högbom CLEAN)...[/yellow]")
    model, residual = hogbom_clean(dirty, psf, gain=0.1, threshold=0.1, max_iters=100)
    
    console.print(f"Residual peak: {np.max(residual):.2f} Jy/beam")
    
    restored = restore_image(model, residual, psf)
    
    console.print("[bold green]Demo completed successfully![/bold green]")
    
    # Save the output to test it works
    import matplotlib.pyplot as plt
    fig, axs = plt.subplots(2, 2, figsize=(10, 10))
    axs[0, 0].imshow(dirty, origin='lower', extent=[-0.02, 0.02, -0.02, 0.02])
    axs[0, 0].set_title("Dirty Image")
    axs[0, 1].imshow(psf, origin='lower', extent=[-0.02, 0.02, -0.02, 0.02])
    axs[0, 1].set_title("PSF")
    axs[1, 0].imshow(model, origin='lower', extent=[-0.02, 0.02, -0.02, 0.02])
    axs[1, 0].set_title("CLEAN Model")
    axs[1, 1].imshow(restored, origin='lower', extent=[-0.02, 0.02, -0.02, 0.02])
    axs[1, 1].set_title("Restored Image")
    plt.savefig("demo_output.png")
    console.print("Saved plot to demo_output.png")

if __name__ == "__main__":
    cli()
