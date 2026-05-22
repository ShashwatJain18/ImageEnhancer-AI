import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:gap/gap.dart';
import '../providers/settings_provider.dart';
import '../services/api_service.dart';
import '../themes/app_theme.dart';

class SettingsScreen extends ConsumerStatefulWidget {
  const SettingsScreen({super.key});

  @override
  ConsumerState<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends ConsumerState<SettingsScreen> {
  late TextEditingController _urlController;
  bool _testingConnection = false;

  @override
  void initState() {
    super.initState();
    final settings = ref.read(settingsProvider);
    _urlController = TextEditingController(text: settings.apiBaseUrl);
  }

  @override
  void dispose() {
    _urlController.dispose();
    super.dispose();
  }

  Future<void> _testConnection() async {
    setState(() => _testingConnection = true);
    final url = _urlController.text.trim();
    try {
      final api = ApiService(baseUrl: url);
      await api.healthCheck();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Connected successfully!'),
            backgroundColor: Colors.green,
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Connection failed: $e'),
            backgroundColor: Colors.red.shade700,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _testingConnection = false);
    }
  }

  void _saveUrl() {
    final url = _urlController.text.trim();
    if (url.isEmpty) return;
    ref.read(settingsProvider.notifier).setApiUrl(url);
    FocusScope.of(context).unfocus();
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Server URL saved.')),
    );
  }

  @override
  Widget build(BuildContext context) {
    final settings = ref.watch(settingsProvider);
    final notifier = ref.read(settingsProvider.notifier);

    return Scaffold(
      extendBodyBehindAppBar: true,
      appBar: AppBar(
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded),
          onPressed: () => Navigator.of(context).pop(),
        ),
        title: const Text('Settings'),
      ),
      body: Container(
        decoration: const BoxDecoration(gradient: AppTheme.bgGradient),
        child: SafeArea(
          child: ListView(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
            children: [
              // Appearance
              _SectionHeader(label: 'Appearance'),
              const Gap(12),
              _SettingTile(
                icon: Icons.dark_mode_outlined,
                title: 'Dark Mode',
                subtitle: 'Use dark theme throughout the app',
                trailing: Switch(
                  value: settings.darkMode,
                  onChanged: notifier.setDarkMode,
                ),
              ),

              const Gap(24),

              // Enhancement options
              _SectionHeader(label: 'Enhancement'),
              const Gap(12),
              _SettingTile(
                icon: Icons.zoom_out_map_rounded,
                title: 'Upscale Factor',
                subtitle: 'Output resolution multiplier',
                trailing: DropdownButton<int>(
                  value: settings.enhanceScale,
                  dropdownColor: AppTheme.darkCard,
                  underline: const SizedBox.shrink(),
                  items: const [
                    DropdownMenuItem(value: 2, child: Text('2×')),
                    DropdownMenuItem(value: 4, child: Text('4×')),
                  ],
                  onChanged: (v) {
                    if (v != null) notifier.setEnhanceScale(v);
                  },
                  style: const TextStyle(
                    color: AppTheme.textPrimary,
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              const Gap(10),
              _SettingTile(
                icon: Icons.face_retouching_natural_rounded,
                title: 'Face Restoration',
                subtitle: 'Run GFPGAN on detected faces',
                trailing: Switch(
                  value: settings.restoreFaces,
                  onChanged: notifier.setRestoreFaces,
                ),
              ),

              const Gap(24),

              // Server configuration
              _SectionHeader(label: 'Backend Server'),
              const Gap(12),
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: AppTheme.darkCard,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: AppTheme.darkBorder),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'API Base URL',
                      style: TextStyle(
                        fontSize: 13,
                        color: AppTheme.textSecondary,
                        fontWeight: FontWeight.w500,
                      ),
                    ),
                    const Gap(10),
                    TextField(
                      controller: _urlController,
                      style: const TextStyle(
                        color: AppTheme.textPrimary,
                        fontSize: 14,
                      ),
                      keyboardType: TextInputType.url,
                      decoration: InputDecoration(
                        hintText: 'http://10.0.2.2:8000',
                        prefixIcon: const Icon(
                          Icons.link_rounded,
                          size: 18,
                          color: AppTheme.textSecondary,
                        ),
                        contentPadding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 12,
                        ),
                      ),
                    ),
                    const Gap(12),
                    Row(
                      children: [
                        Expanded(
                          child: OutlinedButton.icon(
                            icon: _testingConnection
                                ? const SizedBox(
                                    width: 14,
                                    height: 14,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                    ),
                                  )
                                : const Icon(Icons.wifi_tethering_rounded,
                                    size: 16),
                            label: Text(
                                _testingConnection ? 'Testing…' : 'Test'),
                            onPressed:
                                _testingConnection ? null : _testConnection,
                            style: OutlinedButton.styleFrom(
                              foregroundColor: AppTheme.textPrimary,
                              side: const BorderSide(
                                  color: AppTheme.darkBorder),
                              padding:
                                  const EdgeInsets.symmetric(vertical: 12),
                              shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(12)),
                            ),
                          ),
                        ),
                        const Gap(10),
                        Expanded(
                          child: ElevatedButton.icon(
                            icon: const Icon(Icons.save_outlined, size: 16),
                            label: const Text('Save'),
                            onPressed: _saveUrl,
                            style: ElevatedButton.styleFrom(
                              padding:
                                  const EdgeInsets.symmetric(vertical: 12),
                              shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(12)),
                            ),
                          ),
                        ),
                      ],
                    ),
                    const Gap(8),
                    const Text(
                      'Tip: Use 10.0.2.2 to reach localhost from an Android emulator.',
                      style: TextStyle(
                        fontSize: 11,
                        color: AppTheme.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),

              const Gap(24),

              // About
              _SectionHeader(label: 'About'),
              const Gap(12),
              _SettingTile(
                icon: Icons.info_outline_rounded,
                title: 'Version',
                trailing: const Text(
                  '1.0.0',
                  style: TextStyle(
                    color: AppTheme.textSecondary,
                    fontSize: 14,
                  ),
                ),
              ),
              const Gap(10),
              _SettingTile(
                icon: Icons.psychology_outlined,
                title: 'AI Models',
                subtitle: 'Real-ESRGAN x4plus · GFPGAN v1.4',
              ),
              const Gap(10),
              _SettingTile(
                icon: Icons.api_outlined,
                title: 'Backend',
                subtitle: 'FastAPI · Python 3.11',
              ),

              const Gap(32),
            ],
          ),
        ),
      ),
    );
  }
}

class _SectionHeader extends StatelessWidget {
  final String label;
  const _SectionHeader({required this.label});

  @override
  Widget build(BuildContext context) {
    return Text(
      label.toUpperCase(),
      style: const TextStyle(
        fontSize: 11,
        fontWeight: FontWeight.w700,
        color: AppTheme.textSecondary,
        letterSpacing: 1.2,
      ),
    );
  }
}

class _SettingTile extends StatelessWidget {
  final IconData icon;
  final String title;
  final String? subtitle;
  final Widget? trailing;

  const _SettingTile({
    required this.icon,
    required this.title,
    this.subtitle,
    this.trailing,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      decoration: BoxDecoration(
        color: AppTheme.darkCard,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppTheme.darkBorder),
      ),
      child: Row(
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: AppTheme.primaryPurple.withOpacity(0.15),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, size: 18, color: AppTheme.primaryPurple),
          ),
          const Gap(14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                    color: AppTheme.textPrimary,
                  ),
                ),
                if (subtitle != null) ...[
                  const Gap(2),
                  Text(
                    subtitle!,
                    style: const TextStyle(
                      fontSize: 12,
                      color: AppTheme.textSecondary,
                    ),
                  ),
                ],
              ],
            ),
          ),
          if (trailing != null) trailing!,
        ],
      ),
    ).animate().fadeIn(duration: 300.ms);
  }
}
