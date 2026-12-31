const API_URL = 'http://localhost:5000/api/zakat-penghasilan';
let selectedDeleteId = null;

function formatRupiah(angka) {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(angka);
}

function getNamaBulan(bulan) {
    const daftarBulan = [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    return daftarBulan[bulan - 1] || bulan;
}

function renderTable(result) {
    const tbody = document.getElementById('zakat-tbody');
    const totalCount = document.getElementById('total-count');
    const statusMessage = document.getElementById('status-message');
    const tableContainer = document.getElementById('table-container');

    const listData = result.data || [];
    totalCount.textContent = `Total Data: ${result.count ?? listData.length}`;
    tbody.innerHTML = '';

    if (listData.length === 0) {
        statusMessage.className = 'loading';
        statusMessage.textContent = 'Belum ada data zakat penghasilan.';
        statusMessage.style.display = 'block';
        tableContainer.style.display = 'none';
        return;
    }

    listData.forEach((item, index) => {
        const tr = document.createElement('tr');
        const nomor = index + 1;
        const periodeLabel = `${getNamaBulan(item.bulan_periode)} ${item.tahun_periode}`;

        const modeClass = item.mode_perhitungan === 'BRUTO' ? 'badge-bruto' : 'badge-neto';
        const nisabClass = item.memenuhi_nisab ? 'badge-ya' : 'badge-tidak';
        const nisabText = item.memenuhi_nisab ? 'Ya' : 'Tidak';

        tr.innerHTML = `
            <td>#${nomor}</td>
            <td>${periodeLabel}</td>
            <td><span class="badge ${modeClass}">${item.mode_perhitungan}</span></td>
            <td class="text-right">${formatRupiah(item.penghasilan_kotor)}</td>
            <td class="text-right">${formatRupiah(item.penghasilan_bersih)}</td>
            <td class="text-right">${formatRupiah(item.nisab_bulanan)}</td>
            <td><span class="badge ${nisabClass}">${nisabText}</span></td>
            <td class="text-right nominal-zakat">${formatRupiah(item.nominal_zakat)}</td>
            <td>${item.catatan || '-'}</td>
            <td class="text-center">
                <button class="btn-delete-row" onclick="openDeleteModal('${item.id}', '${periodeLabel}')">
                    Hapus
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });

    statusMessage.style.display = 'none';
    tableContainer.style.display = 'block';
}

async function fetchZakatData() {
    const statusMessage = document.getElementById('status-message');
    const tableContainer = document.getElementById('table-container');

    statusMessage.className = 'loading';
    statusMessage.textContent = 'Memuat data dari server...';
    statusMessage.style.display = 'block';
    tableContainer.style.display = 'none';

    try {
        const response = await fetch(API_URL, {
            method: 'GET',
            headers: {
                'Accept': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error(`HTTP Error: ${response.status} (${response.statusText})`);
        }

        const result = await response.json();
        renderTable(result);
    } catch (error) {
        statusMessage.className = 'error';
        statusMessage.innerHTML = `
            Gagal mengambil data dari <strong>${API_URL}</strong>.<br>
            Pastikan server backend sedang berjalan di port 5000 dan CORS sudah diaktifkan.<br>
            <small>Detail: ${error.message}</small>
        `;
        console.error('Fetch error:', error);
    }
}

// --- Kontrol Modal & Form POST ---

function openModal() {
    document.getElementById('zakat-modal').style.display = 'flex';
    document.getElementById('form-error').style.display = 'none';
    togglePengurangFields();
}

function closeModal() {
    document.getElementById('zakat-modal').style.display = 'none';
    document.getElementById('zakat-form').reset();
    togglePengurangFields();
}

function togglePengurangFields() {
    const mode = document.getElementById('mode_perhitungan').value;
    const kebutuhanInput = document.getElementById('pengurang_kebutuhan_pokok');
    const hutangInput = document.getElementById('pengurang_hutang_jatuh_tempo');

    if (mode === 'BRUTO') {
        kebutuhanInput.value = 0;
        hutangInput.value = 0;
        kebutuhanInput.disabled = true;
        hutangInput.disabled = true;
    } else {
        kebutuhanInput.disabled = false;
        hutangInput.disabled = false;
    }
}

async function submitZakatForm(event) {
    event.preventDefault();

    const btnSubmit = document.getElementById('btn-submit');
    const formError = document.getElementById('form-error');

    formError.style.display = 'none';
    btnSubmit.disabled = true;
    btnSubmit.textContent = 'Menyimpan...';

    const payload = {
        tahun_periode: parseInt(document.getElementById('tahun_periode').value, 10),
        bulan_periode: parseInt(document.getElementById('bulan_periode').value, 10),
        mode_perhitungan: document.getElementById('mode_perhitungan').value,
        gaji_pokok: parseFloat(document.getElementById('gaji_pokok').value) || 0,
        penghasilan_lain: parseFloat(document.getElementById('penghasilan_lain').value) || 0,
        pengurang_kebutuhan_pokok: parseFloat(document.getElementById('pengurang_kebutuhan_pokok').value) || 0,
        pengurang_hutang_jatuh_tempo: parseFloat(document.getElementById('pengurang_hutang_jatuh_tempo').value) || 0,
        catatan: document.getElementById('catatan').value.trim()
    };

    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || result.error || `HTTP Error: ${response.status}`);
        }

        closeModal();
        await fetchZakatData();
    } catch (error) {
        formError.textContent = `Gagal menyimpan data: ${error.message}`;
        formError.style.display = 'block';
        console.error('POST error:', error);
    } finally {
        btnSubmit.disabled = false;
        btnSubmit.textContent = 'Simpan Perhitungan';
    }
}

// --- Kontrol Modal & Fungsi DELETE ---

function openDeleteModal(id, periodeLabel) {
    selectedDeleteId = id;
    document.getElementById('delete-periode-label').textContent = periodeLabel;
    document.getElementById('delete-error').style.display = 'none';
    document.getElementById('delete-modal').style.display = 'flex';
}

function closeDeleteModal() {
    selectedDeleteId = null;
    document.getElementById('delete-modal').style.display = 'none';
    document.getElementById('delete-error').style.display = 'none';
}

async function confirmDeleteZakat() {
    if (!selectedDeleteId) return;

    const btnDelete = document.getElementById('btn-confirm-delete');
    const deleteError = document.getElementById('delete-error');

    deleteError.style.display = 'none';
    btnDelete.disabled = true;
    btnDelete.textContent = 'Menghapus...';

    try {
        const response = await fetch(`${API_URL}/${selectedDeleteId}`, {
            method: 'DELETE',
            headers: {
                'Accept': 'application/json'
            }
        });

        // Tangani jika backend mengembalikan 204 No Content maupun 200 JSON
        let result = {};
        if (response.status !== 204) {
            result = await response.json().catch(() => ({}));
        }

        if (!response.ok) {
            throw new Error(result.message || result.error || `HTTP Error: ${response.status}`);
        }

        closeDeleteModal();
        await fetchZakatData();
    } catch (error) {
        deleteError.textContent = `Gagal menghapus data: ${error.message}`;
        deleteError.style.display = 'block';
        console.error('DELETE error:', error);
    } finally {
        btnDelete.disabled = false;
        btnDelete.textContent = 'Ya, Hapus';
    }
}

// Menutup modal jika area gelap di luar modal diklik
window.onclick = function(event) {
    const addModal = document.getElementById('zakat-modal');
    const deleteModal = document.getElementById('delete-modal');

    if (event.target === addModal) {
        closeModal();
    }
    if (event.target === deleteModal) {
        closeDeleteModal();
    }
};

document.addEventListener('DOMContentLoaded', () => {
    fetchZakatData();
    document.getElementById('zakat-form').addEventListener('submit', submitZakatForm);
});