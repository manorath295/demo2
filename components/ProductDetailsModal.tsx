import React from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import Image from 'next/image';
import { Loader2 } from 'lucide-react';

interface ProductDetails {
    id: string;
    productDisplayName: string;
    articleType: string;
    baseColour: string;
    gender: string;
    masterCategory: string;
    subCategory: string;
    season: string;
    usage: string;
    year?: number;
    image_url: string;
    image_path?: string;
}

interface ProductDetailsModalProps {
    productId: string | null;
    isOpen: boolean;
    onClose: () => void;
    onFindSimilar?: (productId: string) => void;
}

export function ProductDetailsModal({
    productId,
    isOpen,
    onClose,
    onFindSimilar,
}: ProductDetailsModalProps) {
    const [product, setProduct] = React.useState<ProductDetails | null>(null);
    const [loading, setLoading] = React.useState(false);
    const [imageError, setImageError] = React.useState(false);

    React.useEffect(() => {
        if (productId && isOpen) {
            fetchProductDetails(productId);
        }
    }, [productId, isOpen]);

    const fetchProductDetails = async (id: string) => {
        setLoading(true);
        try {
            const response = await fetch(`/api/products/${id}`);
            if (response.ok) {
                const data = await response.json();
                setProduct(data);
            }
        } catch (error) {
            console.error('Error fetching product details:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleImageError = () => {
        setImageError(true);
    };

    const getImageSrc = () => {
        if (!product) return '';
        if (imageError && product.image_path) {
            return product.image_path;
        }
        return product.image_url || product.image_path || `/images/${product.id}.jpg`;
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                {loading ? (
                    <div className="flex items-center justify-center py-12">
                        <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    </div>
                ) : product ? (
                    <>
                        <DialogHeader>
                            <DialogTitle className="text-2xl">{product.productDisplayName}</DialogTitle>
                            <DialogDescription>
                                {product.masterCategory} → {product.subCategory} → {product.articleType}
                            </DialogDescription>
                        </DialogHeader>

                        <div className="grid md:grid-cols-2 gap-6 mt-4">
                            {/* Product Image */}
                            <div className="relative aspect-[3/4] bg-gray-100 rounded-lg overflow-hidden">
                                <Image
                                    src={getImageSrc()}
                                    alt={product.productDisplayName}
                                    fill
                                    className="object-cover"
                                    onError={handleImageError}
                                    sizes="(max-width: 768px) 100vw, 50vw"
                                    priority
                                />
                            </div>

                            {/* Product Details */}
                            <div className="space-y-6">
                                {/* Badges */}
                                <div className="flex flex-wrap gap-2">
                                    <Badge variant="default" className="text-sm">
                                        {product.gender}
                                    </Badge>
                                    <Badge variant="secondary" className="text-sm">
                                        {product.baseColour}
                                    </Badge>
                                    <Badge variant="outline" className="text-sm">
                                        {product.articleType}
                                    </Badge>
                                </div>

                                <Separator />

                                {/* Attributes */}
                                <div className="space-y-4">
                                    <h3 className="font-semibold text-lg">Product Information</h3>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <p className="text-sm text-muted-foreground">Category</p>
                                            <p className="font-medium">{product.masterCategory}</p>
                                        </div>

                                        <div>
                                            <p className="text-sm text-muted-foreground">Sub-Category</p>
                                            <p className="font-medium">{product.subCategory}</p>
                                        </div>

                                        <div>
                                            <p className="text-sm text-muted-foreground">Type</p>
                                            <p className="font-medium">{product.articleType}</p>
                                        </div>

                                        <div>
                                            <p className="text-sm text-muted-foreground">Color</p>
                                            <p className="font-medium">{product.baseColour}</p>
                                        </div>

                                        <div>
                                            <p className="text-sm text-muted-foreground">Gender</p>
                                            <p className="font-medium">{product.gender}</p>
                                        </div>

                                        <div>
                                            <p className="text-sm text-muted-foreground">Season</p>
                                            <p className="font-medium">{product.season}</p>
                                        </div>

                                        <div>
                                            <p className="text-sm text-muted-foreground">Usage</p>
                                            <p className="font-medium">{product.usage}</p>
                                        </div>

                                        {product.year && (
                                            <div>
                                                <p className="text-sm text-muted-foreground">Year</p>
                                                <p className="font-medium">{product.year}</p>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <Separator />

                                {/* Actions */}
                                <div className="flex gap-3">
                                    {onFindSimilar && (
                                        <Button
                                            className="flex-1"
                                            onClick={() => {
                                                onFindSimilar(product.id);
                                                onClose();
                                            }}
                                        >
                                            Find Similar Products
                                        </Button>
                                    )}
                                    <Button variant="outline" className="flex-1" onClick={onClose}>
                                        Close
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="text-center py-12 text-muted-foreground">
                        Product not found
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
